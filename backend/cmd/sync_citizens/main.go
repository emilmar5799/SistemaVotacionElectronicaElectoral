package main

import (
	"context"
	"log"

	"github.com/bolivia-voting/backend/blockchain"
	"github.com/bolivia-voting/backend/db"
	"github.com/joho/godotenv"
)

// Registra en Polygon el hash de CI de todos los ciudadanos mock en Supabase.
func main() {
	_ = godotenv.Load()
	if err := db.Connect(); err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	if err := blockchain.Init(); err != nil {
		log.Fatal(err)
	}
	client, err := blockchain.Get()
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()
	rows, err := db.Pool.Query(ctx, "SELECT ci FROM mock_citizens")
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()

	for rows.Next() {
		var ci string
		if err := rows.Scan(&ci); err != nil {
			log.Fatal(err)
		}

		registered, err := client.IsCitizenRegistered(ctx, ci)
		if err != nil {
			log.Printf("error consultando %s: %v", ci, err)
			continue
		}
		if registered {
			log.Printf("ya registrado on-chain: %s", ci)
			continue
		}

		txHash, err := client.RegisterCitizen(ctx, ci)
		if err != nil {
			log.Printf("fallo registro %s: %v", ci, err)
			continue
		}
		log.Printf("CI %s registrado — tx %s", ci, txHash)
	}
}
