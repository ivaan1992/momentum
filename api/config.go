package main

import (
	"log"
	"os"
	"strings"

	"github.com/joho/godotenv"
)

// En tu compu se usan estos valores. En internet se cambian con variables.
var (
	appURL = "http://localhost:5173"
	port   = "8080"
)

func loadConfig() {
	// Vercel avisa cuál es la dirección de la app
	if domain := os.Getenv("VERCEL_PROJECT_PRODUCTION_URL"); domain != "" {
		appURL = "https://" + domain
	}

	// En internet no hay .env: las claves se escriben en la página de Vercel
	if err := godotenv.Load("../.env"); err != nil && !isOnline() && os.Getenv("APP_URL") == "" {
		log.Println("No se leyó ../.env:", err)
	}

	if value := os.Getenv("APP_URL"); value != "" {
		appURL = strings.TrimSuffix(value, "/")
	}
	if value := os.Getenv("PORT"); value != "" {
		port = value
	}
}

func isOnline() bool {
	return strings.HasPrefix(appURL, "https://")
}

// background hace un trabajo aparte, para no hacer esperar a la persona.
// En Vercel el programa se pausa en cuanto responde y el trabajo quedaría
// a medias, así que ahí primero se termina.
func background(job func()) {
	if isOnline() {
		job()
		return
	}
	go job()
}
