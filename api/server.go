package main

import (
	"net/http"
	"time"
)

const maxBodySize = 1 << 20 // 1 MB, de sobra para una tarea

func newServer(api http.Handler) *http.Server {
	// En tu compu, Vite le quita "/api" a las rutas. Vercel no,
	// así que aquí se aceptan de las dos formas.
	routes := http.NewServeMux()
	routes.Handle("/api/", http.StripPrefix("/api", api))
	routes.Handle("/", api)

	return &http.Server{
		Addr:              ":" + port,
		Handler:           protect(routes),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}
}

func protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, maxBodySize)
		w.Header().Set("Cache-Control", "no-store") // son datos privados
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}
