-- Una localidad pertenece a un municipio; un recinto electoral pertenece a una localidad.
-- No se infiere la localidad a partir del municipio: pueden existir varias por municipio.
CREATE TABLE IF NOT EXISTS localities (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    municipality_id INTEGER NOT NULL REFERENCES municipalities(id),
    UNIQUE (municipality_id, name)
);

CREATE TABLE IF NOT EXISTS electoral_precincts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    locality_id INTEGER NOT NULL REFERENCES localities(id),
    UNIQUE (locality_id, name)
);

ALTER TABLE mock_citizens
    ADD COLUMN IF NOT EXISTS precinct_id INTEGER REFERENCES electoral_precincts(id);

CREATE INDEX IF NOT EXISTS idx_localities_municipality ON localities(municipality_id);
CREATE INDEX IF NOT EXISTS idx_precincts_locality ON electoral_precincts(locality_id);
CREATE INDEX IF NOT EXISTS idx_citizens_precinct ON mock_citizens(precinct_id);

-- La ubicación municipal y el recinto del elector deben pertenecer a la misma rama.
CREATE OR REPLACE FUNCTION check_citizen_precinct_municipality() RETURNS trigger AS $$
BEGIN
    IF NEW.precinct_id IS NOT NULL AND NEW.municipality_id IS DISTINCT FROM (
        SELECT l.municipality_id FROM electoral_precincts ep
        JOIN localities l ON l.id = ep.locality_id WHERE ep.id = NEW.precinct_id
    ) THEN
        RAISE EXCEPTION 'El recinto electoral no pertenece al municipio del elector';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS citizen_precinct_municipality ON mock_citizens;
CREATE TRIGGER citizen_precinct_municipality
BEFORE INSERT OR UPDATE OF precinct_id, municipality_id ON mock_citizens
FOR EACH ROW EXECUTE FUNCTION check_citizen_precinct_municipality();
