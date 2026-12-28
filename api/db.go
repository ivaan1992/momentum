package main

import (
	"database/sql"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
	"github.com/tursodatabase/libsql-client-go/libsql"
)

var db *sql.DB

// openDB usa Turso si hay TURSO_DATABASE_URL. Si no, el archivo momentum.db.
func openDB() (*sql.DB, error) {
	url := os.Getenv("TURSO_DATABASE_URL")
	if url == "" {
		if isOnline() {
			log.Fatal("Falta TURSO_DATABASE_URL")
		}
		return sql.Open("sqlite3", "file:momentum.db?_foreign_keys=on")
	}

	connector, err := libsql.NewConnector(url, libsql.WithAuthToken(os.Getenv("TURSO_AUTH_TOKEN")))
	if err != nil {
		return nil, err
	}
	turso := sql.OpenDB(connector)
	turso.SetMaxIdleConns(0) // Turso cierra las conexiones que no se usan
	return turso, nil
}

func connectDB() {
	var err error
	db, err = openDB()
	if err != nil {
		log.Fatal("No se pudo abrir la base de datos: ", err)
	}

	_, err = db.Exec(`
		CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			email TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS sessions (
			token_hash TEXT PRIMARY KEY,
			user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			expires_at INTEGER NOT NULL
		);

		CREATE TABLE IF NOT EXISTS login_attempts (
			email TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);

		CREATE TABLE IF NOT EXISTS password_resets (
			user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
			token_hash TEXT NOT NULL,
			created_at INTEGER NOT NULL
		);

		CREATE TABLE IF NOT EXISTS google_accounts (
			google_id TEXT PRIMARY KEY,
			user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
		);

		CREATE TABLE IF NOT EXISTS google_calendars (
			user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
			refresh_token TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS google_task_calendars (
			user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
			calendar_id TEXT NOT NULL
		);

		CREATE TABLE IF NOT EXISTS tasks (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			title TEXT NOT NULL,
			category TEXT NOT NULL,
			date TEXT NOT NULL,
			time TEXT NOT NULL DEFAULT '',
			time_zone TEXT NOT NULL DEFAULT '',
			done BOOLEAN NOT NULL DEFAULT FALSE,
			done_on TEXT NOT NULL DEFAULT ''
		);
	`)
	if err != nil {
		log.Fatal("No se pudieron crear las tablas: ", err)
	}

	addColumn("time")
	addColumn("time_zone")
	freeCategories()
	addColumn("done_on")

	// Las que marcaste antes de guardar este dato cuentan en su propio día
	if _, err := db.Exec("UPDATE tasks SET done_on = date WHERE done AND done_on = ''"); err != nil {
		log.Fatal("No se pudieron actualizar las tareas: ", err)
	}
	log.Println("Base de datos lista")
}

// freeCategories quita la regla vieja que solo aceptaba 4 categorías.
// SQLite no deja cambiar una regla, así que se copia todo a una tabla nueva.
// Ahora las categorías se revisan en Go, en validCategory.
func freeCategories() {
	var old bool
	err := db.QueryRow("SELECT sql LIKE '%CHECK%' FROM sqlite_master WHERE type = 'table' AND name = 'tasks'").Scan(&old)
	if err != nil {
		log.Fatal("No se pudo revisar la tabla: ", err)
	}
	if !old {
		return
	}

	// Transacción: si algo falla, tu tabla se queda como estaba
	tx, err := db.Begin()
	if err != nil {
		log.Fatal(err)
	}
	defer tx.Rollback()

	_, err = tx.Exec(`
		CREATE TABLE tasks_new (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			title TEXT NOT NULL,
			category TEXT NOT NULL,
			date TEXT NOT NULL,
			time TEXT NOT NULL DEFAULT '',
			time_zone TEXT NOT NULL DEFAULT '',
			done BOOLEAN NOT NULL DEFAULT FALSE
		);

		INSERT INTO tasks_new (id, user_id, title, category, date, time, time_zone, done)
			SELECT id, user_id, title, category, date, time, time_zone, done FROM tasks;

		DROP TABLE tasks;
		ALTER TABLE tasks_new RENAME TO tasks;
	`)
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		log.Fatal("No se pudo actualizar la tabla: ", err)
	}
	log.Println("Tabla de tareas actualizada")
}

// addColumn agrega una columna a tasks si tu base es de antes de que existiera
func addColumn(name string) {
	var exists bool
	err := db.QueryRow("SELECT EXISTS (SELECT 1 FROM pragma_table_info('tasks') WHERE name = ?)", name).Scan(&exists)
	if err == nil && !exists {
		_, err = db.Exec("ALTER TABLE tasks ADD COLUMN " + name + " TEXT NOT NULL DEFAULT ''")
	}
	if err != nil {
		log.Fatal("No se pudo actualizar la tabla: ", err)
	}
}
