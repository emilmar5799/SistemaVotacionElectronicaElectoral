-- 007_citizen_votes_tx_hash.sql
-- Guarda el hash de la transacción on-chain de cada voto para poder
-- mostrarlo en el historial sin re-escanear logs (eth_getLogs está limitado).

ALTER TABLE citizen_votes ADD COLUMN IF NOT EXISTS transaction_hash VARCHAR(66);
