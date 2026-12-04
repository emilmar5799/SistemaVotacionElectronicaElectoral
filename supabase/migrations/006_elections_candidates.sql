-- 006_elections_candidates.sql
-- elections ganan nombre; candidates pierden party;
-- nueva tabla intersección elección <-> candidato con el partido por elección.

-- Nombre legible de la elección (ej. "Elección Presidencial 2027")
ALTER TABLE elections ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT '';

UPDATE elections SET name = 'Elección Presidencial 2027' WHERE name = '';

-- El partido ya no es propiedad del candidato (un candidato puede ir por
-- partidos distintos en cada elección): se mueve a la intersección.
ALTER TABLE candidates DROP COLUMN IF EXISTS party;

-- Intersección: una elección tiene varios candidatos y un candidato puede
-- participar en varias elecciones, cada uno con su partido.
CREATE TABLE IF NOT EXISTS election_candidates (
    election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    candidate_id VARCHAR(50) NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    party VARCHAR(100) NOT NULL DEFAULT '',
    PRIMARY KEY (election_id, candidate_id)
);

-- Seed: enlaza los candidatos demo a las elecciones existentes con su partido
-- (Voto en blanco no tiene partido).
INSERT INTO election_candidates (election_id, candidate_id, party)
SELECT e.id, cp.candidate_id, cp.party
FROM elections e
CROSS JOIN (
    VALUES ('1', 'Party X'), ('2', 'Party Y'), ('3', '')
) AS cp(candidate_id, party)
ON CONFLICT (election_id, candidate_id) DO NOTHING;