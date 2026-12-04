-- 008_vote_transactions.sql
-- Índice autoritativo vote_id -> hash de transacción. Se usa en el historial
-- porque los IDs de elección de la BD pueden cambiar al re-sembrar, mientras
-- que la cadena conserva los votos históricos.

CREATE TABLE IF NOT EXISTS vote_transactions (
    vote_id BIGINT PRIMARY KEY,
    transaction_hash VARCHAR(66) NOT NULL,
    ci_hash VARCHAR(66),
    election_id BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
