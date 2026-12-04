-- Add voted_election_id to track which election a citizen voted in
-- This allows citizens to vote again in a new election period

-- Add the column (nullable for citizens who haven't voted yet)
ALTER TABLE mock_citizens ADD COLUMN IF NOT EXISTS voted_election_id INTEGER DEFAULT NULL;

-- Migrate existing votes: if has_voted = TRUE, link to the last active election
UPDATE mock_citizens
SET voted_election_id = (
    SELECT id FROM elections
    WHERE is_active = TRUE
    ORDER BY id DESC
    LIMIT 1
)
WHERE has_voted = TRUE AND voted_election_id IS NULL;
