package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"time"

	_ "modernc.org/sqlite"
)

var db *sql.DB

type ShadowAIEvent struct {
	ID                   int64  `json:"id"`
	Timestamp            string `json:"timestamp"`
	UserEmail            string `json:"user_email"`
	Domain               string `json:"domain"`
	ViolationType        string `json:"violation_type"`
	BlockedContentSnippet string `json:"blocked_content_snippet"`
}

func initDB() {
	var err error
	db, err = sql.Open("sqlite", "./swif_events.db")
	if err != nil {
		log.Fatalf("Failed to open database: %v", err)
	}

	createTable := `
	CREATE TABLE IF NOT EXISTS shadow_ai_events (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		timestamp TEXT NOT NULL,
		user_email TEXT NOT NULL,
		domain TEXT NOT NULL,
		violation_type TEXT NOT NULL,
		blocked_content_snippet TEXT NOT NULL
	);`

	if _, err = db.Exec(createTable); err != nil {
		log.Fatalf("Failed to create table: %v", err)
	}
	log.Println("Database initialized successfully")
}

func corsMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next(w, r)
	}
}

func handleEvents(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		postEvent(w, r)
	case http.MethodGet:
		getEvents(w, r)
	default:
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}

func postEvent(w http.ResponseWriter, r *http.Request) {
	var event ShadowAIEvent
	if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
		http.Error(w, "Invalid JSON payload", http.StatusBadRequest)
		return
	}

	if event.UserEmail == "" {
		event.UserEmail = "unknown@company.com"
	}
	event.Timestamp = time.Now().UTC().Format(time.RFC3339)

	result, err := db.Exec(
		`INSERT INTO shadow_ai_events (timestamp, user_email, domain, violation_type, blocked_content_snippet)
		 VALUES (?, ?, ?, ?, ?)`,
		event.Timestamp, event.UserEmail, event.Domain, event.ViolationType, event.BlockedContentSnippet,
	)
	if err != nil {
		log.Printf("Failed to insert event: %v", err)
		http.Error(w, "Failed to store event", http.StatusInternalServerError)
		return
	}

	event.ID, _ = result.LastInsertId()
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(event)
}

func getEvents(w http.ResponseWriter, r *http.Request) {
	rows, err := db.Query(
		`SELECT id, timestamp, user_email, domain, violation_type, blocked_content_snippet
		 FROM shadow_ai_events ORDER BY timestamp DESC`,
	)
	if err != nil {
		log.Printf("Failed to query events: %v", err)
		http.Error(w, "Failed to retrieve events", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	events := []ShadowAIEvent{}
	for rows.Next() {
		var e ShadowAIEvent
		if err := rows.Scan(&e.ID, &e.Timestamp, &e.UserEmail, &e.Domain, &e.ViolationType, &e.BlockedContentSnippet); err != nil {
			log.Printf("Failed to scan row: %v", err)
			continue
		}
		events = append(events, e)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(events)
}

func main() {
	initDB()

	mux := http.NewServeMux()
	mux.HandleFunc("/api/events", corsMiddleware(handleEvents))

	log.Println("Swif.ai backend running on :8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
