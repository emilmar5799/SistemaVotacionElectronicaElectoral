package main

import (
	"context"
	"log"
	"os"

	"github.com/bolivia-voting/backend/db"
	"github.com/joho/godotenv"
)

func main() {
	// Try loading from the backend root directory
	if err := godotenv.Load(".env"); err != nil {
		if err := godotenv.Load(); err != nil {
			log.Println("No .env file found, relying on system environment variables")
		}
	}

	if err := db.Connect(); err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer db.Close()

	schema, err := os.ReadFile("../supabase/schema.sql")
	if err != nil {
		// Try fallback path if running from backend root
		schema, err = os.ReadFile("../supabase/schema.sql")
		if err != nil {
			log.Fatalf("Failed to read schema.sql: %v", err)
		}
	}

	log.Println("Executing schema.sql on Supabase...")
	_, err = db.Pool.Exec(context.Background(), string(schema))
	if err != nil {
		log.Fatalf("Failed to execute schema: %v", err)
	}

	log.Println("Schema successfully migrated and mock data inserted to your Supabase project!")
}
