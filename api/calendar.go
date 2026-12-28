package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"
	_ "time/tzdata" // las zonas horarias, por si el servidor no las trae

	"golang.org/x/oauth2"
)

const (
	// Leer tus eventos, y crear un calendario propio de Momentum para tus tareas
	readScope     = "https://www.googleapis.com/auth/calendar.events.readonly"
	tasksScope    = "https://www.googleapis.com/auth/calendar.app.created"
	calendarState = "calendar."
)

var (
	googleEventsURL = "https://www.googleapis.com/calendar/v3/calendars/primary/events"
	googleRevokeURL = "https://oauth2.googleapis.com/revoke"
)

// Event es lo que le mandamos a React
type Event struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	StartDate string `json:"startDate"`
	EndDate   string `json:"endDate"`
	Time      string `json:"time"` // vacío si dura todo el día
}

// Así responde Google (solo los datos que usamos)
type googleTime struct {
	Date     string `json:"date"`     // eventos de todo el día
	DateTime string `json:"dateTime"` // eventos con hora
}

type googleEvents struct {
	Items []struct {
		ID      string     `json:"id"`
		Summary string     `json:"summary"`
		Start   googleTime `json:"start"`
		End     googleTime `json:"end"`
	} `json:"items"`
	NextPageToken string `json:"nextPageToken"`
}

// Manda a Google a pedir permiso para usar el calendario
func calendarStart(w http.ResponseWriter, r *http.Request, userID int) {
	token, err := randomToken()
	if err != nil {
		serverError(w, err)
		return
	}
	state := calendarState + token
	setStateCookie(w, state, 600)

	config := *googleConfig
	config.Scopes = []string{readScope, tasksScope}
	// "offline" pide un permiso que sigue sirviendo aunque cierres la página
	url := config.AuthCodeURL(state, oauth2.AccessTypeOffline, oauth2.SetAuthURLParam("prompt", "consent"))
	http.Redirect(w, r, url, http.StatusFound)
}

// Google regresa aquí (la llama googleCallback)
func saveCalendar(w http.ResponseWriter, r *http.Request) {
	userID, err := currentUserID(r)
	if errors.Is(err, errNoSession) {
		http.Redirect(w, r, "/login", http.StatusFound)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	refreshToken, err := fetchRefreshToken(r.Context(), r.URL.Query().Get("code"))
	if err != nil {
		log.Println("Calendar:", err)
		http.Redirect(w, r, "/calendar?error=calendar", http.StatusFound)
		return
	}

	if err := setupTaskCalendar(r.Context(), userID, refreshToken); err != nil {
		log.Println("Calendar:", err)
		http.Redirect(w, r, "/calendar?error=calendar", http.StatusFound)
		return
	}

	_, err = db.Exec(`
		INSERT INTO google_calendars (user_id, refresh_token) VALUES (?, ?)
		ON CONFLICT (user_id) DO UPDATE SET refresh_token = excluded.refresh_token`,
		userID, refreshToken,
	)
	if err != nil {
		serverError(w, err)
		return
	}
	background(func() { syncAllTasks(userID) })
	http.Redirect(w, r, "/calendar", http.StatusFound)
}

func fetchRefreshToken(ctx context.Context, code string) (string, error) {
	if code == "" {
		return "", errors.New("no se aceptó el permiso")
	}
	token, err := googleConfig.Exchange(ctx, code)
	if err != nil {
		return "", err
	}

	// En la pantalla de Google se puede desmarcar el permiso
	scopes, _ := token.Extra("scope").(string)
	accepted := strings.Fields(scopes)
	if !slices.Contains(accepted, readScope) || !slices.Contains(accepted, tasksScope) {
		return "", errors.New("no se aceptó el permiso del calendario")
	}
	if token.RefreshToken == "" {
		return "", errors.New("Google no mandó el permiso permanente")
	}
	return token.RefreshToken, nil
}

func getEvents(w http.ResponseWriter, r *http.Request, userID int) {
	query := r.URL.Query()
	from, errFrom := time.Parse(time.RFC3339, query.Get("from"))
	to, errTo := time.Parse(time.RFC3339, query.Get("to"))
	zone, errZone := time.LoadLocation(query.Get("timeZone"))
	if errFrom != nil || errTo != nil || errZone != nil {
		http.Error(w, "Fechas inválidas", http.StatusBadRequest)
		return
	}

	var refreshToken string
	err := db.QueryRow(`
		SELECT refresh_token FROM google_calendars
		JOIN google_task_calendars USING (user_id)
		WHERE user_id = ?`, userID).Scan(&refreshToken)
	if errors.Is(err, sql.ErrNoRows) {
		sendEvents(w, false, nil)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	events, err := fetchEvents(r.Context(), refreshToken, from, to, zone)

	// El permiso caducó o lo quitaron desde Google: hay que conectar otra vez
	var tokenError *oauth2.RetrieveError
	if errors.As(err, &tokenError) && tokenError.ErrorCode == "invalid_grant" {
		if _, err := db.Exec("DELETE FROM google_calendars WHERE user_id = ?", userID); err != nil {
			serverError(w, err)
			return
		}
		sendEvents(w, false, nil)
		return
	}
	if err != nil {
		log.Println("Calendar:", err)
		http.Error(w, "No se pudieron cargar tus eventos de Google", http.StatusBadGateway)
		return
	}

	sendEvents(w, true, events)
}

func sendEvents(w http.ResponseWriter, connected bool, events []Event) {
	if events == nil {
		events = []Event{}
	}
	sendJSON(w, http.StatusOK, map[string]any{"connected": connected, "events": events})
}

func fetchEvents(ctx context.Context, refreshToken string, from, to time.Time, zone *time.Location) ([]Event, error) {
	client := googleConfig.Client(ctx, &oauth2.Token{RefreshToken: refreshToken})
	params := url.Values{
		"timeMin":      {from.Format(time.RFC3339)},
		"timeMax":      {to.Format(time.RFC3339)},
		"singleEvents": {"true"}, // separa los eventos que se repiten
		"orderBy":      {"startTime"},
		"maxResults":   {"250"},
	}

	events := []Event{}
	for {
		page, err := fetchPage(client, params)
		if err != nil {
			return nil, err
		}
		for _, item := range page.Items {
			event := Event{ID: item.ID, Title: item.Summary}
			if event.Title == "" {
				event.Title = "(Sin título)"
			}
			if err := event.setDates(item.Start, item.End, zone); err != nil {
				return nil, err
			}
			events = append(events, event)
		}
		if page.NextPageToken == "" {
			return events, nil
		}
		params.Set("pageToken", page.NextPageToken)
	}
}

func fetchPage(client *http.Client, params url.Values) (googleEvents, error) {
	var page googleEvents
	response, err := client.Get(googleEventsURL + "?" + params.Encode())
	if err != nil {
		return page, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return page, fmt.Errorf("Google respondió %s", response.Status)
	}
	return page, json.NewDecoder(response.Body).Decode(&page)
}

func (event *Event) setDates(start, end googleTime, zone *time.Location) error {
	if start.Date != "" {
		// Google manda el día siguiente al último, por eso se le resta uno
		last, err := time.Parse(time.DateOnly, end.Date)
		if err != nil {
			return err
		}
		event.StartDate = start.Date
		event.EndDate = last.AddDate(0, 0, -1).Format(time.DateOnly)
		return nil
	}

	starts, err := time.Parse(time.RFC3339, start.DateTime)
	if err != nil {
		return err
	}
	ends, err := time.Parse(time.RFC3339, end.DateTime)
	if err != nil {
		return err
	}
	// Si termina justo a medianoche, no cuenta como otro día
	if ends.After(starts) {
		ends = ends.Add(-time.Second)
	}
	event.StartDate = starts.In(zone).Format(time.DateOnly)
	event.EndDate = ends.In(zone).Format(time.DateOnly)
	event.Time = starts.In(zone).Format("15:04")
	return nil
}

func disconnectCalendar(w http.ResponseWriter, r *http.Request, userID int) {
	var refreshToken string
	err := db.QueryRow("DELETE FROM google_calendars WHERE user_id = ? RETURNING refresh_token", userID).Scan(&refreshToken)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		serverError(w, err)
		return
	}

	// También le avisa a Google que cancele el permiso
	if refreshToken != "" {
		response, err := http.PostForm(googleRevokeURL, url.Values{"token": {refreshToken}})
		if err != nil {
			log.Println("Calendar:", err)
		} else {
			response.Body.Close()
		}
	}
	w.WriteHeader(http.StatusNoContent)
}
