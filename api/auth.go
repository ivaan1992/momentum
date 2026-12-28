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

	"github.com/mattn/go-sqlite3"
	"golang.org/x/crypto/bcrypt"
)

const sessionDuration = 30 * 24 * time.Hour

type User struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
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

	var dbError sqlite3.Error
	if errors.As(err, &dbError) && dbError.ExtendedCode == sqlite3.ErrConstraintUnique {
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

	var user User
	var hash string
	err := db.QueryRow(
		"SELECT id, name, email, password_hash FROM users WHERE email = ?",
		strings.ToLower(strings.TrimSpace(data.Email)),
	).Scan(&user.ID, &user.Name, &user.Email, &hash)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		serverError(w, err)
		return
	}

	if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(data.Password)) != nil {
		http.Error(w, "Correo o contraseña incorrectos", http.StatusUnauthorized)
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
	var user User
	err := db.QueryRow("SELECT id, name, email FROM users WHERE id = ?", userID).
		Scan(&user.ID, &user.Name, &user.Email)
	if err != nil {
		serverError(w, err)
		return
	}
	sendJSON(w, http.StatusOK, user)
}

// requireUser solo deja pasar a quien tenga una sesión válida
func requireUser(next func(http.ResponseWriter, *http.Request, int)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie("session")
		if err != nil {
			http.Error(w, "Inicia sesión", http.StatusUnauthorized)
			return
		}

		var userID int
		err = db.QueryRow(
			"SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?",
			hashToken(cookie.Value), time.Now().Unix(),
		).Scan(&userID)
		if errors.Is(err, sql.ErrNoRows) {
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

func startSession(w http.ResponseWriter, userID int) error {
	bytes := make([]byte, 32)
	if _, err := rand.Read(bytes); err != nil {
		return err
	}
	token := hex.EncodeToString(bytes)

	_, err := db.Exec(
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
		SameSite: http.SameSiteLaxMode,
		// Al subirla a internet con https, agrega: Secure: true
	})
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}
