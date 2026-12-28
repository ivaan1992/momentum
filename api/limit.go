package main

import "time"

const (
	maxAttempts   = 10
	attemptWindow = 15 * time.Minute
)

// allowLogin apunta un intento de entrar y dice si todavía se permite. Así
// nadie puede probar miles de contraseñas en una cuenta.
func allowLogin(email string) (bool, error) {
	now := time.Now()
	limit := now.Add(-attemptWindow).Unix()

	if _, err := db.Exec("DELETE FROM login_attempts WHERE created_at <= ?", limit); err != nil {
		return false, err
	}

	// Solo se guarda si lleva menos de 10
	result, err := db.Exec(`
		INSERT INTO login_attempts (email, created_at)
		SELECT ?, ? WHERE (SELECT COUNT(*) FROM login_attempts WHERE email = ?) < ?`,
		email, now.Unix(), email, maxAttempts,
	)
	if err != nil {
		return false, err
	}
	saved, err := result.RowsAffected()
	return saved > 0, err
}

func clearAttempts(email string) error {
	_, err := db.Exec("DELETE FROM login_attempts WHERE email = ?", email)
	return err
}
