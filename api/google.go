package main

import (
	"context"
	"crypto/subtle"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/joho/godotenv"
	"golang.org/x/oauth2"
)

var (
	googleConfig      *oauth2.Config
	googleUserInfoURL = "https://openidconnect.googleapis.com/v1/userinfo"

	errEmailTaken  = errors.New("el correo ya tiene una cuenta")
	errGoogleTaken = errors.New("esa cuenta de Google ya está en uso")
)

type GoogleUser struct {
	ID            string `json:"sub"`
	Name          string `json:"name"`
	Email         string `json:"email"`
	EmailVerified bool   `json:"email_verified"`
}

func setupGoogle() {
	// Lee ../.env. Si no existe, usa las variables que ya tenga el sistema.
	if err := godotenv.Load("../.env"); err != nil {
		log.Println("No se leyó ../.env:", err)
	}

	googleConfig = &oauth2.Config{
		ClientID:     os.Getenv("GOOGLE_CLIENT_ID"),
		ClientSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		RedirectURL:  "http://localhost:5173/api/auth/google/callback",
		Scopes:       []string{"openid", "email", "profile"},
		Endpoint: oauth2.Endpoint{
			AuthURL:  "https://accounts.google.com/o/oauth2/v2/auth",
			TokenURL: "https://oauth2.googleapis.com/token",
		},
	}
	if googleConfig.ClientID == "" || googleConfig.ClientSecret == "" {
		log.Println("Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET: no se podrá entrar con Google")
	}
}

// Paso 1: manda a la persona a la página de Google
func googleStart(w http.ResponseWriter, r *http.Request) {
	state, err := randomToken()
	if err != nil {
		serverError(w, err)
		return
	}
	setStateCookie(w, state, 600)

	url := googleConfig.AuthCodeURL(state, oauth2.SetAuthURLParam("prompt", "select_account"))
	http.Redirect(w, r, url, http.StatusFound)
}

// Paso 2: Google la regresa aquí con un código
func googleCallback(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie("google_state")
	setStateCookie(w, "", -1)
	state := r.URL.Query().Get("state")
	if err != nil || subtle.ConstantTimeCompare([]byte(cookie.Value), []byte(state)) != 1 {
		http.Redirect(w, r, "/login?error=google", http.StatusFound)
		return
	}

	// El mismo regreso sirve para conectar el calendario
	if strings.HasPrefix(state, calendarState) {
		saveCalendar(w, r)
		return
	}

	// Si ya había entrado, conecta Google a su cuenta en lugar de crear otra
	currentID, err := currentUserID(r)
	loggedIn := err == nil
	if err != nil && !errors.Is(err, errNoSession) {
		serverError(w, err)
		return
	}
	errorPage := "/login"
	if loggedIn {
		errorPage = "/profile"
	}

	googleUser, err := fetchGoogleUser(r.Context(), r.URL.Query().Get("code"))
	if err != nil {
		log.Println("Google:", err)
		http.Redirect(w, r, errorPage+"?error=google", http.StatusFound)
		return
	}

	if loggedIn {
		err = connectGoogle(currentID, googleUser)
	} else {
		currentID, err = findOrCreateGoogleUser(googleUser)
	}
	if errors.Is(err, errEmailTaken) {
		http.Redirect(w, r, errorPage+"?error=email", http.StatusFound)
		return
	}
	if errors.Is(err, errGoogleTaken) {
		http.Redirect(w, r, errorPage+"?error=taken", http.StatusFound)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	if loggedIn {
		http.Redirect(w, r, "/profile", http.StatusFound)
		return
	}
	if err := startSession(w, currentID); err != nil {
		serverError(w, err)
		return
	}
	http.Redirect(w, r, "/", http.StatusFound)
}

// Cambia el código por un permiso y pregunta quién es
func fetchGoogleUser(ctx context.Context, code string) (GoogleUser, error) {
	var user GoogleUser
	if code == "" {
		return user, errors.New("no llegó el código")
	}

	token, err := googleConfig.Exchange(ctx, code)
	if err != nil {
		return user, err
	}

	response, err := googleConfig.Client(ctx, token).Get(googleUserInfoURL)
	if err != nil {
		return user, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return user, fmt.Errorf("userinfo respondió %s", response.Status)
	}

	if err := json.NewDecoder(response.Body).Decode(&user); err != nil {
		return user, err
	}
	if user.ID == "" || !user.EmailVerified {
		return user, errors.New("la cuenta no tiene un correo verificado")
	}
	user.Email = strings.ToLower(user.Email)
	if user.Name == "" {
		user.Name = user.Email
	}
	return user, nil
}

func findOrCreateGoogleUser(googleUser GoogleUser) (int, error) {
	var userID int
	err := db.QueryRow("SELECT user_id FROM google_accounts WHERE google_id = ?", googleUser.ID).Scan(&userID)
	if err == nil || !errors.Is(err, sql.ErrNoRows) {
		return userID, err
	}

	// Una transacción: se guardan las dos cosas o ninguna
	tx, err := db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	// Sin contraseña: a esta cuenta solo se entra con Google
	err = tx.QueryRow(
		"INSERT INTO users (name, email, password_hash) VALUES (?, ?, '') RETURNING id",
		googleUser.Name, googleUser.Email,
	).Scan(&userID)
	if isUniqueError(err) {
		return 0, errEmailTaken
	}
	if err != nil {
		return 0, err
	}

	_, err = tx.Exec("INSERT INTO google_accounts (google_id, user_id) VALUES (?, ?)", googleUser.ID, userID)
	if err != nil {
		return 0, err
	}
	return userID, tx.Commit()
}

func connectGoogle(userID int, googleUser GoogleUser) error {
	var ownerID int
	err := db.QueryRow("SELECT user_id FROM google_accounts WHERE google_id = ?", googleUser.ID).Scan(&ownerID)
	if err == nil {
		if ownerID == userID {
			return nil
		}
		return errGoogleTaken
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}

	_, err = db.Exec("INSERT INTO google_accounts (google_id, user_id) VALUES (?, ?)", googleUser.ID, userID)
	if isUniqueError(err) {
		return errGoogleTaken
	}
	return err
}

func setStateCookie(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{
		Name:     "google_state",
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}
