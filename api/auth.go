package main

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const sessionDuration = 30 * 24 * time.Hour

var errNoSession = errors.New("no hay sesión")

type User struct {
	ID          int    `json:"id"`
	Name        string `json:"name"`
	Email       string `json:"email"`
	HasGoogle   bool   `json:"hasGoogle"`
	HasCalendar bool   `json:"hasCalendar"`
}

type Credentials struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

func register(w http.ResponseWriter, r *http.Request) {
	var data Credentials
	if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	data.Name = strings.TrimSpace(data.Name)
	data.Email = strings.ToLower(strings.TrimSpace(data.Email))

	if data.Name == "" {
		http.Error(w, "Escribe tu nombre", http.StatusBadRequest)
		return
	}
	if address, err := mail.ParseAddress(data.Email); err != nil || address.Address != data.Email {
		http.Error(w, "Escribe un correo válido", http.StatusBadRequest)
		return
	}
	if len(data.Password) < 8 || len(data.Password) > 72 {
		http.Error(w, "La contraseña debe tener entre 8 y 72 caracteres", http.StatusBadRequest)
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(data.Password), bcrypt.DefaultCost)
	if err != nil {
		serverError(w, err)
		return
	}

	user := User{Name: data.Name, Email: data.Email}
	err = db.QueryRow(
		"INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?) RETURNING id",
		user.Name, user.Email, string(hash),
	).Scan(&user.ID)

	if isUniqueError(err) {
		http.Error(w, "Ese correo ya tiene una cuenta", http.StatusConflict)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	if err := startSession(w, user.ID); err != nil {
		serverError(w, err)
		return
	}
	sendJSON(w, http.StatusCreated, user)
}

func login(w http.ResponseWriter, r *http.Request) {
	var data Credentials
	if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	email := strings.ToLower(strings.TrimSpace(data.Email))
	allowed, err := allowLogin(email)
	if err != nil {
		serverError(w, err)
		return
	}
	if !allowed {
		http.Error(w, "Demasiados intentos. Espera 15 minutos o recupera tu contraseña.", http.StatusTooManyRequests)
		return
	}

	var userID int
	var hash string
	err = db.QueryRow(
		"SELECT id, password_hash FROM users WHERE email = ?",
		email,
	).Scan(&userID, &hash)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		serverError(w, err)
		return
	}

	if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(data.Password)) != nil {
		http.Error(w, "Correo o contraseña incorrectos", http.StatusUnauthorized)
		return
	}

	if err := clearAttempts(email); err != nil {
		serverError(w, err)
		return
	}

	user, err := findUser(userID)
	if err != nil {
		serverError(w, err)
		return
	}
	if err := startSession(w, user.ID); err != nil {
		serverError(w, err)
		return
	}
	sendJSON(w, http.StatusOK, user)
}

func logout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie("session"); err == nil {
		if _, err := db.Exec("DELETE FROM sessions WHERE token_hash = ?", hashToken(cookie.Value)); err != nil {
			serverError(w, err)
			return
		}
	}
	setSessionCookie(w, "", -1)
	w.WriteHeader(http.StatusNoContent)
}

func getMe(w http.ResponseWriter, r *http.Request, userID int) {
	user, err := findUser(userID)
	if err != nil {
		serverError(w, err)
		return
	}
	sendJSON(w, http.StatusOK, user)
}

func findUser(userID int) (User, error) {
	var user User
	err := db.QueryRow(`
		SELECT id, name, email,
			EXISTS (SELECT 1 FROM google_accounts WHERE user_id = users.id),
			EXISTS (
				SELECT 1 FROM google_calendars
				JOIN google_task_calendars USING (user_id)
				WHERE user_id = users.id
			)
		FROM users WHERE id = ?`, userID,
	).Scan(&user.ID, &user.Name, &user.Email, &user.HasGoogle, &user.HasCalendar)
	return user, err
}

// requireUser solo deja pasar a quien tenga una sesión válida
func requireUser(next func(http.ResponseWriter, *http.Request, int)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, err := currentUserID(r)
		if errors.Is(err, errNoSession) {
			http.Error(w, "Inicia sesión", http.StatusUnauthorized)
			return
		}
		if err != nil {
			serverError(w, err)
			return
		}

		next(w, r, userID)
	}
}

// currentUserID dice de quién es la sesión de esta petición
func currentUserID(r *http.Request) (int, error) {
	cookie, err := r.Cookie("session")
	if err != nil {
		return 0, errNoSession
	}

	var userID int
	err = db.QueryRow(
		"SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?",
		hashToken(cookie.Value), time.Now().Unix(),
	).Scan(&userID)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, errNoSession
	}
	return userID, err
}

func startSession(w http.ResponseWriter, userID int) error {
	token, err := randomToken()
	if err != nil {
		return err
	}

	_, err = db.Exec(
		"INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
		hashToken(token), userID, time.Now().Add(sessionDuration).Unix(),
	)
	if err != nil {
		return err
	}

	setSessionCookie(w, token, int(sessionDuration.Seconds()))
	return nil
}

func setSessionCookie(w http.ResponseWriter, token string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   isOnline(), // en internet, solo viaja por https
		SameSite: http.SameSiteLaxMode,
	})
}

func randomToken() (string, error) {
	bytes := make([]byte, 32)
	_, err := rand.Read(bytes)
	return hex.EncodeToString(bytes), err
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// isUniqueError dice si la base rechazó un dato por estar repetido
func isUniqueError(err error) bool {
	return err != nil && strings.Contains(err.Error(), "UNIQUE constraint failed")
}
