-- 005_citizen_votes.sql
-- Registro de participación ciudadano <-> elección.
-- Solo indica SI el ciudadano votó en esa elección (no POR QUIÉN; eso vive on-chain).

-- Tabla intermedia: un ciudadano puede votar en varias elecciones,
-- y una elección tiene la participación de varios ciudadanos.
CREATE TABLE IF NOT EXISTS citizen_votes (
    ci VARCHAR(20) NOT NULL REFERENCES mock_citizens(ci) ON DELETE CASCADE,
    election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    has_voted BOOLEAN NOT NULL DEFAULT TRUE,
    voted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (ci, election_id)
);

-- Migrar la información histórica de mock_citizens a citizen_votes
INSERT INTO citizen_votes (ci, election_id, has_voted)
SELECT ci, voted_election_id, TRUE
FROM mock_citizens
WHERE has_voted = TRUE AND voted_election_id IS NOT NULL
ON CONFLICT (ci, election_id) DO NOTHING;

-- Esto ya no vive en mock_citizens
ALTER TABLE mock_citizens DROP COLUMN IF EXISTS has_voted;
ALTER TABLE mock_citizens DROP COLUMN IF EXISTS voted_election_id;