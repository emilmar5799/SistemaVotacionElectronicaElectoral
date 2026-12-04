-- Instantánea geográfica de los votos NUEVOS confirmados en la cadena.
-- No se reconstruye la ubicación de votos antiguos a partir del padrón actual.
CREATE TABLE IF NOT EXISTS vote_geography (
    contract_address VARCHAR(42) NOT NULL,
    vote_id BIGINT NOT NULL,
    election_id INTEGER NOT NULL REFERENCES elections(id),
    department_id INTEGER NOT NULL REFERENCES departments(id),
    candidate_id VARCHAR(50) NOT NULL REFERENCES candidates(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (contract_address, vote_id)
);

CREATE INDEX IF NOT EXISTS idx_vote_geography_results
ON vote_geography (contract_address, election_id, department_id, candidate_id);

CREATE INDEX IF NOT EXISTS idx_citizen_votes_election_time
ON citizen_votes (election_id, voted_at);
