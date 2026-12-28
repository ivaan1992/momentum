package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"sync"
	"time"

	"golang.org/x/oauth2"
)

var googleCalendarsURL = "https://www.googleapis.com/calendar/v3/calendars"

// Cuánto dura en Google Calendar una tarea con hora
const taskDuration = time.Hour

// Un cambio a la vez, para que dos clics seguidos no se encimen
var syncMutex sync.Mutex

// googleError guarda el código con el que respondió Google
type googleError struct{ status int }

func (e googleError) Error() string {
	return fmt.Sprintf("Google respondió %d", e.status)
}

func hasStatus(err error, codes ...int) bool {
	var failed googleError
	if !errors.As(err, &failed) {
		return false
	}
	for _, code := range codes {
		if failed.status == code {
			return true
		}
	}
	return false
}

// callGoogle manda una petición con JSON y lee la respuesta en result
func callGoogle(client *http.Client, method, address string, body, result any) error {
	var content io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return err
		}
		content = bytes.NewReader(data)
	}

	request, err := http.NewRequest(method, address, content)
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/json")

	response, err := client.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode >= 300 {
		return googleError{response.StatusCode}
	}
	if result == nil {
		return nil
	}
	return json.NewDecoder(response.Body).Decode(result)
}

// setupTaskCalendar usa el calendario "Momentum" que ya exista, o crea uno
func setupTaskCalendar(ctx context.Context, userID int, refreshToken string) error {
	client := googleConfig.Client(ctx, &oauth2.Token{RefreshToken: refreshToken})

	var calendarID string
	err := db.QueryRow("SELECT calendar_id FROM google_task_calendars WHERE user_id = ?", userID).Scan(&calendarID)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if calendarID != "" {
		err := callGoogle(client, http.MethodGet, calendarURL(calendarID), nil, nil)
		if !hasStatus(err, http.StatusNotFound, http.StatusForbidden) {
			return err
		}
		// Lo borraron, o es otra cuenta de Google: se crea uno nuevo
	}

	_, err = createTaskCalendar(client, userID)
	return err
}

func createTaskCalendar(client *http.Client, userID int) (string, error) {
	var calendar struct {
		ID string `json:"id"`
	}
	err := callGoogle(client, http.MethodPost, googleCalendarsURL, map[string]string{"summary": "Momentum"}, &calendar)
	if err != nil {
		return "", err
	}

	_, err = db.Exec(`
		INSERT INTO google_task_calendars (user_id, calendar_id) VALUES (?, ?)
		ON CONFLICT (user_id) DO UPDATE SET calendar_id = excluded.calendar_id`,
		userID, calendar.ID,
	)
	return calendar.ID, err
}

// syncTask copia una tarea a Google Calendar. Se llama con "go", así la
// página no espera a Google. Si falla, la tarea sigue guardada en Momentum.
func syncTask(userID, taskID int) {
	syncTasks(userID, []int{taskID})
}

func syncAllTasks(userID int) {
	rows, err := db.Query("SELECT id FROM tasks WHERE user_id = ?", userID)
	if err != nil {
		log.Println("Sync:", err)
		return
	}
	defer rows.Close()

	var ids []int
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			log.Println("Sync:", err)
			return
		}
		ids = append(ids, id)
	}
	if err := rows.Err(); err != nil {
		log.Println("Sync:", err)
		return
	}
	syncTasks(userID, ids)
}

func syncTasks(userID int, taskIDs []int) {
	syncMutex.Lock()
	defer syncMutex.Unlock()

	var refreshToken, calendarID string
	err := db.QueryRow(`
		SELECT refresh_token, calendar_id FROM google_calendars
		JOIN google_task_calendars USING (user_id)
		WHERE user_id = ?`, userID,
	).Scan(&refreshToken, &calendarID)
	if errors.Is(err, sql.ErrNoRows) {
		return // no ha conectado su calendario
	}
	if err != nil {
		log.Println("Sync:", err)
		return
	}

	client := googleConfig.Client(context.Background(), &oauth2.Token{RefreshToken: refreshToken})
	client.Timeout = 15 * time.Second

	for _, taskID := range taskIDs {
		calendarID, err = sendTask(client, userID, taskID, calendarID)
		if err != nil {
			log.Printf("Sync de la tarea %d: %v", taskID, err)
		}
	}
}

// sendTask deja el evento igual que la tarea. Regresa el calendario que usó.
func sendTask(client *http.Client, userID, taskID int, calendarID string) (string, error) {
	eventID := fmt.Sprintf("momentum%d", taskID)
	eventsURL := calendarURL(calendarID) + "/events"

	// Siempre lee la tarea de la base, para mandar su versión más reciente
	var title, date, hour, zone string
	var done bool
	err := db.QueryRow("SELECT title, date, time, time_zone, done FROM tasks WHERE id = ? AND user_id = ?", taskID, userID).
		Scan(&title, &date, &hour, &zone, &done)
	if errors.Is(err, sql.ErrNoRows) {
		err := callGoogle(client, http.MethodDelete, eventsURL+"/"+eventID, nil, nil)
		if hasStatus(err, http.StatusNotFound, http.StatusGone) {
			err = nil // ya no estaba
		}
		return calendarID, err
	}
	if err != nil {
		return calendarID, err
	}

	start, end, err := eventTimes(date, hour, zone)
	if err != nil {
		return calendarID, err
	}
	if done {
		title = "✓ " + title
	}
	event := map[string]any{
		"id":           eventID,
		"summary":      title,
		"status":       "confirmed",
		"transparency": "transparent", // no te marca como ocupado
		"start":        start,
		"end":          end,
		"reminders":    map[string]any{"useDefault": false},
	}

	// Primero intenta actualizarlo. Si no existe, lo crea.
	err = callGoogle(client, http.MethodPut, eventsURL+"/"+eventID, event, nil)
	if !hasStatus(err, http.StatusNotFound) {
		return calendarID, err
	}
	err = callGoogle(client, http.MethodPost, eventsURL, event, nil)
	if !hasStatus(err, http.StatusNotFound) {
		return calendarID, err
	}

	// Borraron el calendario completo desde Google
	calendarID, err = createTaskCalendar(client, userID)
	if err != nil {
		return calendarID, err
	}
	err = callGoogle(client, http.MethodPost, calendarURL(calendarID)+"/events", event, nil)
	return calendarID, err
}

// eventTimes arma el inicio y el fin como los pide Google
func eventTimes(date, hour, zone string) (start, end map[string]string, err error) {
	if hour == "" {
		// Todo el día: Google pide como fin el día siguiente
		day, err := time.Parse(time.DateOnly, date)
		if err != nil {
			return nil, nil, err
		}
		return map[string]string{"date": date},
			map[string]string{"date": day.AddDate(0, 0, 1).Format(time.DateOnly)}, nil
	}

	location, err := time.LoadLocation(zone)
	if err != nil {
		return nil, nil, err
	}
	starts, err := time.ParseInLocation("2006-01-02 15:04", date+" "+hour, location)
	if err != nil {
		return nil, nil, err
	}
	ends := starts.Add(taskDuration)
	return map[string]string{"dateTime": starts.Format(time.RFC3339), "timeZone": zone},
		map[string]string{"dateTime": ends.Format(time.RFC3339), "timeZone": zone}, nil
}

func calendarURL(calendarID string) string {
	return googleCalendarsURL + "/" + url.PathEscape(calendarID)
}
