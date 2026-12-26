package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
)

type Task struct {
	ID       int    `json:"id"`
	Title    string `json:"title"`
	Category string `json:"category"`
	Date     string `json:"date"`
	Done     bool   `json:"done"`
}

type TaskChanges struct {
	Title    *string `json:"title"`
	Category *string `json:"category"`
	Done     *bool   `json:"done"`
}

func sendJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func serverError(w http.ResponseWriter, err error) {
	log.Println(err)
	http.Error(w, "Algo falló en el servidor", http.StatusInternalServerError)
}

func getTasks(w http.ResponseWriter, r *http.Request, userID int) {
	rows, err := db.Query("SELECT id, title, category, date, done FROM tasks WHERE user_id = ? ORDER BY id", userID)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()

	tasks := []Task{}
	for rows.Next() {
		var task Task
		err := rows.Scan(&task.ID, &task.Title, &task.Category, &task.Date, &task.Done)
		if err != nil {
			serverError(w, err)
			return
		}
		tasks = append(tasks, task)
	}
	if err := rows.Err(); err != nil {
		serverError(w, err)
		return
	}

	sendJSON(w, http.StatusOK, tasks)
}

func createTask(w http.ResponseWriter, r *http.Request, userID int) {
	var task Task
	err := json.NewDecoder(r.Body).Decode(&task)
	if err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}
	if task.Title == "" {
		http.Error(w, "El título es obligatorio", http.StatusBadRequest)
		return
	}

	err = db.QueryRow(
		"INSERT INTO tasks (user_id, title, category, date, done) VALUES (?, ?, ?, ?, ?) RETURNING id",
		userID, task.Title, task.Category, task.Date, task.Done,
	).Scan(&task.ID)
	if err != nil {
		serverError(w, err)
		return
	}

	sendJSON(w, http.StatusCreated, task)
}

func updateTask(w http.ResponseWriter, r *http.Request, userID int) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		http.Error(w, "El id debe ser un número", http.StatusBadRequest)
		return
	}

	var changes TaskChanges
	err = json.NewDecoder(r.Body).Decode(&changes)
	if err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}
	if changes.Title != nil && *changes.Title == "" {
		http.Error(w, "El título es obligatorio", http.StatusBadRequest)
		return
	}

	var task Task
	err = db.QueryRow(`
		UPDATE tasks SET
			title = COALESCE(?, title),
			category = COALESCE(?, category),
			done = COALESCE(?, done)
		WHERE id = ? AND user_id = ?
		RETURNING id, title, category, date, done`,
		changes.Title, changes.Category, changes.Done, id, userID,
	).Scan(&task.ID, &task.Title, &task.Category, &task.Date, &task.Done)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "No existe esa tarea", http.StatusNotFound)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	sendJSON(w, http.StatusOK, task)
}

func deleteTask(w http.ResponseWriter, r *http.Request, userID int) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		http.Error(w, "El id debe ser un número", http.StatusBadRequest)
		return
	}

	result, err := db.Exec("DELETE FROM tasks WHERE id = ? AND user_id = ?", id, userID)
	if err != nil {
		serverError(w, err)
		return
	}
	deleted, err := result.RowsAffected()
	if err != nil {
		serverError(w, err)
		return
	}
	if deleted == 0 {
		http.Error(w, "No existe esa tarea", http.StatusNotFound)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func main() {
	connectDB()

	mux := http.NewServeMux()
	mux.HandleFunc("POST /register", register)
	mux.HandleFunc("POST /login", login)
	mux.HandleFunc("POST /logout", logout)
	mux.HandleFunc("GET /me", requireUser(getMe))

	mux.HandleFunc("GET /tasks", requireUser(getTasks))
	mux.HandleFunc("POST /tasks", requireUser(createTask))
	mux.HandleFunc("PATCH /tasks/{id}", requireUser(updateTask))
	mux.HandleFunc("DELETE /tasks/{id}", requireUser(deleteTask))

	log.Println("API en http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", mux))
}
