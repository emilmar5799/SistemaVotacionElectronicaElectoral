package main

import (
	"context"
	"log"

	"github.com/bolivia-voting/backend/blockchain"
	votecrypto "github.com/bolivia-voting/backend/crypto"
	"github.com/bolivia-voting/backend/db"
	"github.com/joho/godotenv"
)

// Backfill de transaction_hash en citizen_votes para votos emitidos antes de
// persistir el hash al momento de votar.
func main() {
	if err := godotenv.Load(".env"); err != nil {
		log.Println("No .env file found, relying on system environment variables")
	}

	if err := db.Connect(); err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer db.Close()

	if err := blockchain.Init(); err != nil {
		log.Fatalf("Blockchain init failed: %v", err)
	}
	chain, err := blockchain.Get()
	if err != nil {
		log.Fatalf("Blockchain unavailable: %v", err)
	}

	ctx := context.Background()
	votes, err := chain.FetchAllVotes(ctx)
	if err != nil {
		log.Fatalf("FetchAllVotes: %v", err)
	}
	log.Printf("votos on-chain: %d", len(votes))

	hashes, err := chain.VoteTxHashes(ctx, votes)
	if err != nil {
		log.Fatalf("VoteTxHashes: %v", err)
	}

	indexed := 0
	for _, v := range votes {
		tx := hashes[v.VoteID]
		if tx == "" {
			log.Printf("voto %d: hash no encontrado", v.VoteID)
			continue
		}

		if _, err := db.Pool.Exec(ctx,
			`INSERT INTO vote_transactions (vote_id, transaction_hash, ci_hash, election_id)
			 VALUES ($1, $2, $3, $4)
			 ON CONFLICT (vote_id) DO UPDATE SET transaction_hash = EXCLUDED.transaction_hash`,
			v.VoteID, tx, v.CitizenCiHash, v.ElectionID); err != nil {
			log.Printf("voto %d: insert vote_transactions falló: %v", v.VoteID, err)
			continue
		}
		indexed++
		log.Printf("voto %d -> %s", v.VoteID, tx)

		// Respaldo por (ci, election_id) cuando la fila de participación existe.
		if payload, err := votecrypto.DecryptVotePayload(v.EncryptedPayload); err == nil {
			_, _ = db.Pool.Exec(ctx,
				`UPDATE citizen_votes SET transaction_hash = $1 WHERE ci = $2 AND election_id = $3`,
				tx, payload.CI, v.ElectionID)
		}
	}
	log.Printf("vote_transactions indexados: %d", indexed)
}
