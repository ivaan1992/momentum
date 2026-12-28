package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"mime"
	"net"
	"net/http"
	"net/smtp"
	"os"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const (
	resetDuration = 30 * time.Minute
	resetWait     = time.Minute // para no llenarle el correo a nadie
)

// Paso 1: la persona escribe su correo
func forgotPassword(w http.ResponseWriter, r *http.Request) {
	var data Credentials
	if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
		return
	}

	// Siempre se responde lo mismo, tenga cuenta o no
	background(func() { sendReset(strings.ToLower(strings.TrimSpace(data.Email))) })
	w.WriteHeader(http.StatusNoContent)
}

func sendReset(email string) {
	var userID int
	err := db.QueryRow("SELECT id FROM users WHERE email = ?", email).Scan(&userID)
	if errors.Is(err, sql.ErrNoRows) {
		return
	}
	if err != nil {
		log.Println("Contraseña:", err)
		return
	}

	token, err := randomToken()
	if err != nil {
		log.Println("Contraseña:", err)
		return
	}

	// Un solo enlace por persona: el nuevo reemplaza al anterior.
	// Si pidió otro hace menos de un minuto, no cambia nada.
	now := time.Now()
	result, err := db.Exec(`
		INSERT INTO password_resets (user_id, token_hash, created_at) VALUES (?, ?, ?)
		ON CONFLICT (user_id) DO UPDATE
			SET token_hash = excluded.token_hash, created_at = excluded.created_at
			WHERE created_at <= ?`,
		userID, hashToken(token), now.Unix(), now.Add(-resetWait).Unix(),
	)
	if err != nil {
		log.Println("Contraseña:", err)
		return
	}
	if saved, err := result.RowsAffected(); err != nil || saved == 0 {
		return
	}

	body := "Hola:\n\n" +
		"Para poner una contraseña nueva en Momentum, abre este enlace:\n\n" +
		appURL + "/reset?token=" + token + "\n\n" +
		"Sirve una sola vez y vence en 30 minutos.\n" +
		"Si tú no lo pediste, ignora este correo: tu contraseña no cambia.\n"
	if err := sendEmail(email, "Cambia tu contraseña de Momentum", body); err != nil {
		log.Println("Correo:", err)
	}
}

// Paso 2: abre el enlace y escribe la contraseña nueva
func resetPassword(w http.ResponseWriter, r *http.Request) {
	var data struct {
		Token    string `json:"token"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
		http.Error(w, "JSON inválido", http.StatusBadRequest)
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

	// Transacción: se hace todo o nada
	tx, err := db.Begin()
	if err != nil {
		serverError(w, err)
		return
	}
	defer tx.Rollback()

	// Borra el enlace al usarlo, para que no sirva dos veces
	var userID int
	err = tx.QueryRow(
		"DELETE FROM password_resets WHERE token_hash = ? AND created_at > ? RETURNING user_id",
		hashToken(data.Token), time.Now().Add(-resetDuration).Unix(),
	).Scan(&userID)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "Este enlace ya venció o ya se usó. Pide otro.", http.StatusBadRequest)
		return
	}
	if err != nil {
		serverError(w, err)
		return
	}

	if _, err := tx.Exec("UPDATE users SET password_hash = ? WHERE id = ?", string(hash), userID); err != nil {
		serverError(w, err)
		return
	}
	// Cierra todas las sesiones, por si alguien más había entrado
	if _, err := tx.Exec("DELETE FROM sessions WHERE user_id = ?", userID); err != nil {
		serverError(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		serverError(w, err)
		return
	}

	setSessionCookie(w, "", -1)
	w.WriteHeader(http.StatusNoContent)
}

// sendEmail manda un correo con tu cuenta de Gmail. Si todavía no la
// configuras, lo escribe en la terminal para que puedas probar.
func sendEmail(to, subject, body string) error {
	user := os.Getenv("SMTP_USER")
	password := strings.ReplaceAll(os.Getenv("SMTP_PASSWORD"), " ", "")
	if user == "" || password == "" {
		if isOnline() {
			return errors.New("falta SMTP_USER o SMTP_PASSWORD")
		}
		log.Printf("Falta SMTP_USER o SMTP_PASSWORD. El correo para %s diría:\n\n%s", to, body)
		return nil
	}

	server := os.Getenv("SMTP_SERVER")
	if server == "" {
		server = "smtp.gmail.com:587"
	}
	from := os.Getenv("SMTP_FROM")
	if from == "" {
		from = user
	}
	host, _, err := net.SplitHostPort(server)
	if err != nil {
		return err
	}

	message := fmt.Sprintf(
		"From: Momentum <%s>\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\n"+
			"Content-Type: text/plain; charset=utf-8\r\n\r\n%s",
		from, to, mime.QEncoding.Encode("utf-8", subject), strings.ReplaceAll(body, "\n", "\r\n"),
	)
	return smtp.SendMail(server, smtp.PlainAuth("", user, password, host), from, []string{to}, []byte(message))
}
