package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"time"
)

type Task struct {
	ID       int    `json:"id"`
	Title    string `json:"title"`
	Category string `json:"category"`
	Date     string `json:"date"`
	Time     string `json:"time"` // vacía si no tiene hora
	TimeZone string `json:"timeZone"`
	Done     bool   `json:"done"`
	DoneOn   string `json:"doneOn"` // el día que la marcaste como hecha
}

type TaskChanges struct {
	Title    *string `json:"title"`
	Category *string `json:"category"`
	Date     *string `json:"date"`
	Time     *string `json:"time"`
	TimeZone *string `json:"timeZone"`
	Done     *bool   `json:"done"`
	DoneOn   *string `json:"doneOn"`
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
	rows, err := db.Query("SELECT id, title, category, date, time, time_zone, done, done_on FROM tasks WHERE user_id = ? ORDER BY date, time, id", userID)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()

	tasks := []Task{}
	for rows.Next() {
		var task Task
		err := rows.Scan(&task.ID, &task.Title, &task.Category, &task.Date, &task.Time, &task.TimeZone, &task.Done, &task.DoneOn)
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

	if !validCategory(task.Category) {
		http.Error(w, "Esa categoría no existe", http.StatusBadRequest)
		return
	}
	if !validWhen(task.Date, task.Time, task.TimeZone) {
		http.Error(w, "La fecha o la hora no son válidas", http.StatusBadRequest)
		return
	}

	err = db.QueryRow(
		"INSERT INTO tasks (user_id, title, category, date, time, time_zone, done) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
		userID, task.Title, task.Category, task.Date, task.Time, task.TimeZone, task.Done,
	).Scan(&task.ID)
	if err != nil {
		serverError(w, err)
		return
	}

	background(func() { syncTask(userID, task.ID) })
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

	if changes.Category != nil && !validCategory(*changes.Category) {
		http.Error(w, "Esa categoría no existe", http.StatusBadRequest)
		return
	}

	// La fecha, la hora y la zona van juntas: se cambian las tres o ninguna
	if changes.Date != nil || changes.Time != nil || changes.TimeZone != nil {
		if changes.Date == nil || changes.Time == nil || changes.TimeZone == nil ||
			!validWhen(*changes.Date, *changes.Time, *changes.TimeZone) {
			http.Error(w, "La fecha o la hora no son válidas", http.StatusBadRequest)
			return
		}
	}

	// Al marcarla se guarda el día; al desmarcarla se borra
	if changes.Done == nil {
		changes.DoneOn = nil
	} else if !*changes.Done {
		empty := ""
		changes.DoneOn = &empty
	} else if changes.DoneOn == nil || !validWhen(*changes.DoneOn, "", "") {
		http.Error(w, "Falta el día en que la terminaste", http.StatusBadRequest)
		return
	}

	var task Task
	err = db.QueryRow(`
		UPDATE tasks SET
			title = COALESCE(?, title),
			category = COALESCE(?, category),
			date = COALESCE(?, date),
			time = COALESCE(?, time),
			time_zone = COALESCE(?, time_zone),
			done = COALESCE(?, done),
			done_on = COALESCE(?, done_on)
		WHERE id = ? AND user_id = ?
		RETURNING id, title, category, date, time, time_zone, done, done_on`,
		changes.Title, changes.Category, changes.Date, changes.Time, changes.TimeZone, changes.Done, changes.DoneOn, id, userID,
	).Scan(&task.ID, &task.Title, &task.Category, &task.Date, &task.Time, &task.TimeZone, &task.Done, &task.DoneOn)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "No existe esa tarea", http.StatusNotFound)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	background(func() { syncTask(userID, task.ID) })
	sendJSON(w, http.StatusOK, task)
}

func validCategory(category string) bool {
	switch category {
	case "work", "learning", "health", "home", "personal":
		return true
	}
	return false
}

// validWhen revisa el día (2026-12-26) y, si tiene, la hora (17:30) y su zona
func validWhen(date, hour, zone string) bool {
	if _, err := time.Parse(time.DateOnly, date); err != nil {
		return false
	}
	if hour == "" {
		return true
	}
	if _, err := time.Parse("15:04", hour); err != nil || len(hour) != 5 || zone == "" {
		return false
	}
	_, err := time.LoadLocation(zone)
	return err == nil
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

	background(func() { syncTask(userID, id) })
	w.WriteHeader(http.StatusNoContent)
}

func main() {
	loadConfig()
	setupGoogle()
	connectDB()

	mux := http.NewServeMux()
	mux.HandleFunc("POST /register", register)
	mux.HandleFunc("POST /login", login)
	mux.HandleFunc("POST /logout", logout)
	mux.HandleFunc("POST /forgot", forgotPassword)
	mux.HandleFunc("POST /reset", resetPassword)
	mux.HandleFunc("GET /me", requireUser(getMe))
	mux.HandleFunc("GET /auth/google", googleStart)
	mux.HandleFunc("GET /auth/google/callback", googleCallback)

	mux.HandleFunc("GET /auth/google/calendar", requireUser(calendarStart))
	mux.HandleFunc("GET /events", requireUser(getEvents))
	mux.HandleFunc("DELETE /calendar", requireUser(disconnectCalendar))

	mux.HandleFunc("GET /tasks", requireUser(getTasks))
	mux.HandleFunc("POST /tasks", requireUser(createTask))
	mux.HandleFunc("PATCH /tasks/{id}", requireUser(updateTask))
	mux.HandleFunc("DELETE /tasks/{id}", requireUser(deleteTask))

	log.Println("Momentum en el puerto " + port)
	log.Fatal(newServer(mux).ListenAndServe())
}
