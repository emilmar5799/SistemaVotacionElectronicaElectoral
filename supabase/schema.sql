-- Schema for Roles
CREATE TABLE IF NOT EXISTS role (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Schema for Geographic Hierarchy (countries -> departments -> provinces -> municipalities)
CREATE TABLE IF NOT EXISTS countries (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    country_id INTEGER NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
    UNIQUE (country_id, name)
);

CREATE TABLE IF NOT EXISTS provinces (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    UNIQUE (department_id, name)
);

CREATE TABLE IF NOT EXISTS municipalities (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    province_id INTEGER NOT NULL REFERENCES provinces(id) ON DELETE CASCADE,
    UNIQUE (province_id, name)
);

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

-- Schema for Mock Citizens
CREATE TABLE IF NOT EXISTS mock_citizens (
    ci VARCHAR(20) PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    municipality_id INTEGER REFERENCES municipalities(id), -- Ubicación: deriva provincia, departamento y país por FK
    precinct_id INTEGER REFERENCES electoral_precincts(id),
    password_hash VARCHAR(255) NOT NULL, -- For simplicity, we might store plain text in mock or hash it
    role_id INTEGER REFERENCES role(id) DEFAULT 1
);

ALTER TABLE mock_citizens ADD COLUMN IF NOT EXISTS precinct_id INTEGER REFERENCES electoral_precincts(id);
CREATE INDEX IF NOT EXISTS idx_localities_municipality ON localities(municipality_id);
CREATE INDEX IF NOT EXISTS idx_precincts_locality ON electoral_precincts(locality_id);
CREATE INDEX IF NOT EXISTS idx_citizens_precinct ON mock_citizens(precinct_id);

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

-- Eliminar rastros del modelo anterior (lo relativo a votar vive en citizen_votes)
ALTER TABLE mock_citizens DROP COLUMN IF EXISTS has_voted;
ALTER TABLE mock_citizens DROP COLUMN IF EXISTS voted_election_id;

-- Schema for Candidates
-- El partido NO es del candidato: un candidato puede competir por partidos
-- distintos según la elección, por eso vive en election_candidates.
CREATE TABLE IF NOT EXISTS candidates (
    id VARCHAR(50) PRIMARY KEY,
    citizen_ci VARCHAR(20) REFERENCES mock_citizens(ci) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    image_url TEXT
);

ALTER TABLE candidates ADD COLUMN IF NOT EXISTS citizen_ci VARCHAR(20) REFERENCES mock_citizens(ci) ON DELETE SET NULL;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS image_url TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_candidates_citizen_ci_unique
    ON candidates(citizen_ci)
    WHERE citizen_ci IS NOT NULL;

-- Eliminar rastro del modelo anterior (party vino de aquí antes)
ALTER TABLE candidates DROP COLUMN IF EXISTS party;

-- Schema for Election Periods
-- Pueden existir varias elecciones activas a la vez.
CREATE TABLE IF NOT EXISTS elections (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL DEFAULT '', -- Ej: "Elección Presidencial 2027"
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_by VARCHAR(20) REFERENCES mock_citizens(ci),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_period CHECK (end_time > start_time)
);

ALTER TABLE elections ADD COLUMN IF NOT EXISTS name VARCHAR(120) NOT NULL DEFAULT '';

-- Registro de participación ciudadano <-> elección (si votó, no por quién).
CREATE TABLE IF NOT EXISTS citizen_votes (
    ci VARCHAR(20) NOT NULL REFERENCES mock_citizens(ci) ON DELETE CASCADE,
    election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    has_voted BOOLEAN NOT NULL DEFAULT TRUE,
    voted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    transaction_hash VARCHAR(66),
    PRIMARY KEY (ci, election_id)
);

ALTER TABLE citizen_votes ADD COLUMN IF NOT EXISTS transaction_hash VARCHAR(66);

-- Índice autoritativo vote_id -> hash de transacción (independiente de los IDs
-- de elección de la BD, que pueden cambiar al re-sembrar).
CREATE TABLE IF NOT EXISTS vote_transactions (
    vote_id BIGINT PRIMARY KEY,
    transaction_hash VARCHAR(66) NOT NULL,
    ci_hash VARCHAR(66),
    election_id BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Intersección elección <-> candidato, con el partido por elección.
CREATE TABLE IF NOT EXISTS election_candidates (
    election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    candidate_id VARCHAR(50) NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    party VARCHAR(100) NOT NULL DEFAULT '',
    PRIMARY KEY (election_id, candidate_id)
);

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
CREATE INDEX IF NOT EXISTS idx_citizen_votes_election_time ON citizen_votes (election_id, voted_at);

-- Insert Roles
INSERT INTO role (id, name) VALUES
(1, 'voter'),
(2, 'electoralJury'),
(3, 'admin')
ON CONFLICT (id) DO NOTHING;

-- Insert some mock candidates
INSERT INTO candidates (id, name, description) VALUES
('1', 'Candidate A', 'Visionary leader for the future.'),
('2', 'Candidate B', 'Experienced and reliable.'),
('3', 'Blank Vote', 'Voto en blanco.')
ON CONFLICT (id) DO NOTHING;


-- ===================== SEED: BOLIVIA =====================

INSERT INTO countries (name, code) VALUES ('Bolivia', 'BO')
ON CONFLICT (code) DO NOTHING;

-- Departamentos (9)
INSERT INTO departments (name, country_id) VALUES
('Chuquisaca', (SELECT id FROM countries WHERE code = 'BO')),
('La Paz', (SELECT id FROM countries WHERE code = 'BO')),
('Cochabamba', (SELECT id FROM countries WHERE code = 'BO')),
('Oruro', (SELECT id FROM countries WHERE code = 'BO')),
('Potosí', (SELECT id FROM countries WHERE code = 'BO')),
('Tarija', (SELECT id FROM countries WHERE code = 'BO')),
('Santa Cruz', (SELECT id FROM countries WHERE code = 'BO')),
('Beni', (SELECT id FROM countries WHERE code = 'BO')),
('Pando', (SELECT id FROM countries WHERE code = 'BO'))
ON CONFLICT (country_id, name) DO NOTHING;

-- ============ CHUQUISACA (10 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Oropeza', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Azurduy', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Tomina', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Jaime Zudáñez', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Yamparáez', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Belisario Boeto', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Hernando Siles', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Luis Calvo', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Nor Cinti', (SELECT id FROM departments WHERE name = 'Chuquisaca')),
('Sud Cinti', (SELECT id FROM departments WHERE name = 'Chuquisaca'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Sucre', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Oropeza')),
('Yotala', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Oropeza')),
('Poroma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Oropeza')),
('Villa Azurduy', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Azurduy')),
('Tarvita', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Azurduy')),
('Padilla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Tomina')),
('Tomina', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Tomina')),
('Sopachuy', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Tomina')),
('El Villar', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Tomina')),
('Villa Alcalá', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Tomina')),
('Zudáñez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Jaime Zudáñez')),
('Presto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Jaime Zudáñez')),
('Mojocoya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Jaime Zudáñez')),
('Icla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Jaime Zudáñez')),
('Tarabuco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Yamparáez')),
('Yamparáez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Yamparáez')),
('Villa Serrano', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Belisario Boeto')),
('Monteagudo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Hernando Siles')),
('Huacareta', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Hernando Siles')),
('Villa Vaca Guzmán', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Luis Calvo')),
('Huacaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Luis Calvo')),
('Macharetí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Luis Calvo')),
('Camargo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Nor Cinti')),
('San Lucas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Nor Cinti')),
('Villa Abecia', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Sud Cinti')),
('Culpina', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Chuquisaca' AND p.name = 'Sud Cinti'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ LA PAZ (20 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Abel Iturralde', (SELECT id FROM departments WHERE name = 'La Paz')),
('Aroma', (SELECT id FROM departments WHERE name = 'La Paz')),
('Bautista Saavedra', (SELECT id FROM departments WHERE name = 'La Paz')),
('Eliodoro Camacho', (SELECT id FROM departments WHERE name = 'La Paz')),
('Caranavi', (SELECT id FROM departments WHERE name = 'La Paz')),
('Franz Tamayo', (SELECT id FROM departments WHERE name = 'La Paz')),
('Gualberto Villarroel', (SELECT id FROM departments WHERE name = 'La Paz')),
('Ingavi', (SELECT id FROM departments WHERE name = 'La Paz')),
('Inquisivi', (SELECT id FROM departments WHERE name = 'La Paz')),
('José Manuel Pando', (SELECT id FROM departments WHERE name = 'La Paz')),
('Larecaja', (SELECT id FROM departments WHERE name = 'La Paz')),
('Loayza', (SELECT id FROM departments WHERE name = 'La Paz')),
('Los Andes', (SELECT id FROM departments WHERE name = 'La Paz')),
('Manco Kapac', (SELECT id FROM departments WHERE name = 'La Paz')),
('Muñecas', (SELECT id FROM departments WHERE name = 'La Paz')),
('Murillo', (SELECT id FROM departments WHERE name = 'La Paz')),
('Nor Yungas', (SELECT id FROM departments WHERE name = 'La Paz')),
('Omasuyos', (SELECT id FROM departments WHERE name = 'La Paz')),
('Pacajes', (SELECT id FROM departments WHERE name = 'La Paz')),
('Sud Yungas', (SELECT id FROM departments WHERE name = 'La Paz'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Ixiamas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Abel Iturralde')),
('San Buenaventura', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Abel Iturralde')),
('Sica Sica', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Ayo Ayo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Calamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Patacamaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Colquencha', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Collana', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Umala', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Aroma')),
('Charazani', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Bautista Saavedra')),
('Curva', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Bautista Saavedra')),
('Puerto Acosta', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Eliodoro Camacho')),
('Mocomoco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Eliodoro Camacho')),
('Puerto Carabuco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Eliodoro Camacho')),
('Humanata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Eliodoro Camacho')),
('Caranavi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Caranavi')),
('Alto Beni', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Caranavi')),
('Apolo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Franz Tamayo')),
('Pelechuco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Franz Tamayo')),
('San Pedro de Curahuara', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Gualberto Villarroel')),
('Chacarilla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Gualberto Villarroel')),
('Papel Pampa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Gualberto Villarroel')),
('Viacha', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Guaqui', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Tiahuanacu', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Desaguadero', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Laja', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Jesús de Machaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('San Andrés de Machaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Taraco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Ingavi')),
('Inquisivi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Quime', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Cajuata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Colquiri', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Ichoca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Licoma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Inquisivi')),
('Santiago de Machaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'José Manuel Pando')),
('Catacora', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'José Manuel Pando')),
('Sorata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Guanay', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Tacacoma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Combaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Quiabaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Tipuani', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Mapiri', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Teoponte', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Larecaja')),
('Luribay', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Loayza')),
('Sapahaqui', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Loayza')),
('Yaco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Loayza')),
('Malla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Loayza')),
('Cairoma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Loayza')),
('Pucarani', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Los Andes')),
('Batallas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Los Andes')),
('Puerto Pérez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Los Andes')),
('Copacabana', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Manco Kapac')),
('San Pedro de Tiquina', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Manco Kapac')),
('Tito Yupanqui', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Manco Kapac')),
('Chuma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Muñecas')),
('Ayata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Muñecas')),
('Aucapata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Muñecas')),
('La Paz', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Murillo')),
('Palca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Murillo')),
('Mecapaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Murillo')),
('Achocalla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Murillo')),
('El Alto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Murillo')),
('Coroico', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Nor Yungas')),
('Coripata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Nor Yungas')),
('Achacachi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Omasuyos')),
('Ancoraimes', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Omasuyos')),
('Huarina', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Omasuyos')),
('Huatajata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Omasuyos')),
('Santiago de Huata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Omasuyos')),
('Coro Coro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Caquiaviri', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Calacoto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Comanche', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Charaña', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Waldo Ballivián', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Nazacara', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Callapa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Pacajes')),
('Chulumani', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Sud Yungas')),
('Irupana', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Sud Yungas')),
('Yanacachi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Sud Yungas')),
('Palos Blancos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Sud Yungas')),
('La Asunta', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'La Paz' AND p.name = 'Sud Yungas'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ COCHABAMBA (16 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Arani', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Arque', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Ayopaya', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Bolívar', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Campero', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Capinota', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Carrasco', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Cercado', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Chapare', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Esteban Arce', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Germán Jordán', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Mizque', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Punata', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Quillacollo', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Tapacarí', (SELECT id FROM departments WHERE name = 'Cochabamba')),
('Tiraque', (SELECT id FROM departments WHERE name = 'Cochabamba'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Arani', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Arani')),
('Vacas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Arani')),
('Arque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Arque')),
('Tacopaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Arque')),
('Independencia', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Ayopaya')),
('Morochata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Ayopaya')),
('Cocapata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Ayopaya')),
('Ayopaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Ayopaya')),
('Bolívar', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Bolívar')),
('Capinota', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Capinota')),
('Santiváñez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Capinota')),
('Sicaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Capinota')),
('Aiquile', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Campero')),
('Pasorapa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Campero')),
('Omereque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Campero')),
('Totora', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Pojo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Pocona', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Chimoré', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Puerto Villarroel', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Entre Ríos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Carrasco')),
('Cochabamba', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Cercado')),
('Sacaba', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Chapare')),
('Colomi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Chapare')),
('Villa Tunari', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Chapare')),
('Tarata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Esteban Arce')),
('Anzaldo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Esteban Arce')),
('Arbieto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Esteban Arce')),
('Sacabamba', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Esteban Arce')),
('Cliza', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Germán Jordán')),
('Toco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Germán Jordán')),
('Tolata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Germán Jordán')),
('Mizque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Mizque')),
('Vila Vila', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Mizque')),
('Alalay', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Mizque')),
('Punata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Punata')),
('Villa Rivero', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Punata')),
('San Benito', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Punata')),
('Tacachi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Punata')),
('Cuchumuela', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Punata')),
('Quillacollo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Quillacollo')),
('Sipe Sipe', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Quillacollo')),
('Tiquipaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Quillacollo')),
('Vinto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Quillacollo')),
('Colcapirhua', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Quillacollo')),
('Tapacarí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Tapacarí')),
('Tiraque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Tiraque')),
('Shinahota', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Cochabamba' AND p.name = 'Tiraque'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ SANTA CRUZ (15 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Andrés Ibáñez', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Ángel Sandoval', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Caballero', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Chiquitos', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Cordillera', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Florida', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Germán Busch', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Guarayos', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Ichilo', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Ñuflo de Chávez', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Obispo Santiestevan', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Sara', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Vallegrande', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Velasco', (SELECT id FROM departments WHERE name = 'Santa Cruz')),
('Warnes', (SELECT id FROM departments WHERE name = 'Santa Cruz'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Santa Cruz de la Sierra', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('La Guardia', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('El Torno', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('Cotoca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('Porongo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('La Angostura', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Andrés Ibáñez')),
('San Matías', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ángel Sandoval')),
('Comarapa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Caballero')),
('Saipina', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Caballero')),
('San José de Chiquitos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Chiquitos')),
('Pailón', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Chiquitos')),
('Roboré', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Chiquitos')),
('Lagunillas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Camiri', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Boyuibe', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Charagua', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Cabezas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Gutiérrez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Cuevo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Cordillera')),
('Samaipata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Florida')),
('Mairana', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Florida')),
('Pampa Grande', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Florida')),
('Quirusillas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Florida')),
('Puerto Suárez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Germán Busch')),
('Puerto Quijarro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Germán Busch')),
('El Carmen Rivero Tórrez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Germán Busch')),
('Ascensión de Guarayos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Guarayos')),
('Urubichá', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Guarayos')),
('El Puente', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Guarayos')),
('Yapacaní', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ichilo')),
('San Carlos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ichilo')),
('Buena Vista', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ichilo')),
('Concepción', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('San Javier', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('San Ramón', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('San Julián', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('Cuatro Cañadas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('San Antonio de Lomerío', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Ñuflo de Chávez')),
('Montero', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Obispo Santiestevan')),
('General Saavedra', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Obispo Santiestevan')),
('Mineros', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Obispo Santiestevan')),
('Fernández Alonso', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Obispo Santiestevan')),
('San Pedro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Obispo Santiestevan')),
('Portachuelo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Sara')),
('Santa Rosa del Sara', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Sara')),
('Colpa Bélgica', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Sara')),
('Vallegrande', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Vallegrande')),
('Trigal', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Vallegrande')),
('Moro Moro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Vallegrande')),
('Postrer Valle', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Vallegrande')),
('Pucará', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Vallegrande')),
('San Ignacio de Velasco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Velasco')),
('San Miguel de Velasco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Velasco')),
('San Rafael de Velasco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Velasco')),
('Warnes', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Warnes')),
('Okinawa Uno', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Santa Cruz' AND p.name = 'Warnes'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ BENI (8 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Cercado', (SELECT id FROM departments WHERE name = 'Beni')),
('Iténez', (SELECT id FROM departments WHERE name = 'Beni')),
('José Ballivián', (SELECT id FROM departments WHERE name = 'Beni')),
('Mamoré', (SELECT id FROM departments WHERE name = 'Beni')),
('Marbán', (SELECT id FROM departments WHERE name = 'Beni')),
('Moxos', (SELECT id FROM departments WHERE name = 'Beni')),
('Vaca Díez', (SELECT id FROM departments WHERE name = 'Beni')),
('Yacuma', (SELECT id FROM departments WHERE name = 'Beni'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Trinidad', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Cercado')),
('San Javier', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Cercado')),
('Magdalena', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Iténez')),
('Baures', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Iténez')),
('Huacaraje', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Iténez')),
('Reyes', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'José Ballivián')),
('San Borja', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'José Ballivián')),
('Santa Rosa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'José Ballivián')),
('Rurrenabaque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'José Ballivián')),
('San Joaquín', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Mamoré')),
('San Ramón', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Mamoré')),
('Puerto Siles', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Mamoré')),
('Loreto', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Marbán')),
('San Andrés', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Marbán')),
('San Ignacio de Moxos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Moxos')),
('Riberalta', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Vaca Díez')),
('Guayaramerín', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Vaca Díez')),
('Santa Ana del Yacuma', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Yacuma')),
('Exaltación', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Beni' AND p.name = 'Yacuma'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ PANDO (5 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Abuná', (SELECT id FROM departments WHERE name = 'Pando')),
('Federico Román', (SELECT id FROM departments WHERE name = 'Pando')),
('Madre de Dios', (SELECT id FROM departments WHERE name = 'Pando')),
('Manuripi', (SELECT id FROM departments WHERE name = 'Pando')),
('Nicolás Suárez', (SELECT id FROM departments WHERE name = 'Pando'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Santa Rosa del Abuná', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Abuná')),
('Ingavi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Abuná')),
('Nueva Esperanza', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Federico Román')),
('Villa Nueva', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Federico Román')),
('Santos Mercado', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Federico Román')),
('Puerto Gonzalo Moreno', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Madre de Dios')),
('San Lorenzo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Madre de Dios')),
('Sena', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Madre de Dios')),
('Puerto Rico', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Manuripi')),
('Filadelfia', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Manuripi')),
('San Pedro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Manuripi')),
('Cobija', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Nicolás Suárez')),
('Porvenir', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Nicolás Suárez')),
('Bolpebra', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Nicolás Suárez')),
('Bella Flor', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Pando' AND p.name = 'Nicolás Suárez'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ ORURO (16 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Atahuallpa', (SELECT id FROM departments WHERE name = 'Oruro')),
('Carangas', (SELECT id FROM departments WHERE name = 'Oruro')),
('Cercado', (SELECT id FROM departments WHERE name = 'Oruro')),
('Eduardo Avaroa', (SELECT id FROM departments WHERE name = 'Oruro')),
('Ladislao Cabrera', (SELECT id FROM departments WHERE name = 'Oruro')),
('Litoral', (SELECT id FROM departments WHERE name = 'Oruro')),
('Nor Carangas', (SELECT id FROM departments WHERE name = 'Oruro')),
('Pantaleón Dalence', (SELECT id FROM departments WHERE name = 'Oruro')),
('Poopó', (SELECT id FROM departments WHERE name = 'Oruro')),
('Puerto de Mejillones', (SELECT id FROM departments WHERE name = 'Oruro')),
('Sajama', (SELECT id FROM departments WHERE name = 'Oruro')),
('San Pedro de Totora', (SELECT id FROM departments WHERE name = 'Oruro')),
('Saucarí', (SELECT id FROM departments WHERE name = 'Oruro')),
('Sebastián Pagador', (SELECT id FROM departments WHERE name = 'Oruro')),
('Sud Carangas', (SELECT id FROM departments WHERE name = 'Oruro')),
('Tomás Barrón', (SELECT id FROM departments WHERE name = 'Oruro'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Sabaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Atahuallpa')),
('Coipasa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Atahuallpa')),
('Chipaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Atahuallpa')),
('Corque', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Carangas')),
('Choquecota', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Carangas')),
('Turco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Carangas')),
('Oruro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Cercado')),
('Caracollo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Cercado')),
('El Choro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Cercado')),
('Paria', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Cercado')),
('Soracachi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Cercado')),
('Challapata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Eduardo Avaroa')),
('Santuario de Quillacas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Eduardo Avaroa')),
('Salinas de Garcí Mendoza', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Ladislao Cabrera')),
('Pampa Aullagas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Ladislao Cabrera')),
('Huachacalla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Litoral')),
('Escara', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Litoral')),
('Cruz de Machacamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Litoral')),
('Yunguyo del Litoral', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Litoral')),
('Esmeralda', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Litoral')),
('Huayllamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Nor Carangas')),
('Huanuni', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Pantaleón Dalence')),
('Machacamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Pantaleón Dalence')),
('Poopó', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Poopó')),
('Pazña', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Poopó')),
('Antequera', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Poopó')),
('La Rivera', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Puerto de Mejillones')),
('Todos Santos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Puerto de Mejillones')),
('Carangas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Puerto de Mejillones')),
('Curahuara de Carangas', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Sajama')),
('Sajama', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Sajama')),
('Totora', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'San Pedro de Totora')),
('Toledo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Saucarí')),
('Santiago de Huari', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Sebastián Pagador')),
('Andamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Sud Carangas')),
('Belén de Andamarca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Sud Carangas')),
('Eucaliptus', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Oruro' AND p.name = 'Tomás Barrón'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ POTOSÍ (16 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Alonso de Ibáñez', (SELECT id FROM departments WHERE name = 'Potosí')),
('Antonio Quijarro', (SELECT id FROM departments WHERE name = 'Potosí')),
('Bernardino Bilbao', (SELECT id FROM departments WHERE name = 'Potosí')),
('Charcas', (SELECT id FROM departments WHERE name = 'Potosí')),
('Chayanta', (SELECT id FROM departments WHERE name = 'Potosí')),
('Cornelio Saavedra', (SELECT id FROM departments WHERE name = 'Potosí')),
('Daniel Campos', (SELECT id FROM departments WHERE name = 'Potosí')),
('Enrique Baldivieso', (SELECT id FROM departments WHERE name = 'Potosí')),
('José María Linares', (SELECT id FROM departments WHERE name = 'Potosí')),
('Modesto Omiste', (SELECT id FROM departments WHERE name = 'Potosí')),
('Nor Chichas', (SELECT id FROM departments WHERE name = 'Potosí')),
('Nor Lípez', (SELECT id FROM departments WHERE name = 'Potosí')),
('Rafael Bustillo', (SELECT id FROM departments WHERE name = 'Potosí')),
('Sud Chichas', (SELECT id FROM departments WHERE name = 'Potosí')),
('Sud Lípez', (SELECT id FROM departments WHERE name = 'Potosí')),
('Tomás Frías', (SELECT id FROM departments WHERE name = 'Potosí'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Sacaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Alonso de Ibáñez')),
('Caripuyo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Alonso de Ibáñez')),
('Uyuni', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Antonio Quijarro')),
('Tomave', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Antonio Quijarro')),
('Porco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Antonio Quijarro')),
('Arampampa', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Bernardino Bilbao')),
('Acasio', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Bernardino Bilbao')),
('San Pedro de Buena Vista', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Charcas')),
('Toro Toro', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Charcas')),
('Colquechaca', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Chayanta')),
('Ravelo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Chayanta')),
('Pocoata', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Chayanta')),
('Ocurí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Chayanta')),
('Betanzos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Cornelio Saavedra')),
('Chaquí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Cornelio Saavedra')),
('Tacobamba', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Cornelio Saavedra')),
('Llica', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Daniel Campos')),
('Tahua', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Daniel Campos')),
('San Agustín', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Enrique Baldivieso')),
('Puna', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'José María Linares')),
('Caiza D', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'José María Linares')),
('Villazón', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Modesto Omiste')),
('Cotagaita', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Nor Chichas')),
('Vitichi', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Nor Chichas')),
('Colcha K', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Nor Lípez')),
('Uncía', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Rafael Bustillo')),
('Chayanta', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Rafael Bustillo')),
('Llallagua', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Rafael Bustillo')),
('Tupiza', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Sud Chichas')),
('Atocha', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Sud Chichas')),
('San Pablo de Lípez', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Sud Lípez')),
('San Antonio de Esmoruco', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Sud Lípez')),
('Mojinete', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Sud Lípez')),
('Potosí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Tomás Frías')),
('Tinguipaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Tomás Frías')),
('Yocalla', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Tomás Frías')),
('Urmiri', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Potosí' AND p.name = 'Tomás Frías'))
ON CONFLICT (province_id, name) DO NOTHING;

-- ============ TARIJA (6 provincias) ============
INSERT INTO provinces (name, department_id) VALUES
('Aniceto Arce', (SELECT id FROM departments WHERE name = 'Tarija')),
('Burnet O''Connor', (SELECT id FROM departments WHERE name = 'Tarija')),
('Cercado', (SELECT id FROM departments WHERE name = 'Tarija')),
('Eustaquio Méndez', (SELECT id FROM departments WHERE name = 'Tarija')),
('Gran Chaco', (SELECT id FROM departments WHERE name = 'Tarija')),
('José María Avilés', (SELECT id FROM departments WHERE name = 'Tarija'))
ON CONFLICT (department_id, name) DO NOTHING;

INSERT INTO municipalities (name, province_id) VALUES
('Padcaya', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Aniceto Arce')),
('Bermejo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Aniceto Arce')),
('Entre Ríos', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Burnet O''Connor')),
('Tarija', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Cercado')),
('San Lorenzo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Eustaquio Méndez')),
('El Puente', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Eustaquio Méndez')),
('Yacuiba', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Gran Chaco')),
('Villamontes', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Gran Chaco')),
('Caraparí', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'Gran Chaco')),
('Uriondo', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'José María Avilés')),
('Yunchará', (SELECT p.id FROM provinces p JOIN departments d ON p.department_id = d.id WHERE d.name = 'Tarija' AND p.name = 'José María Avilés'))
ON CONFLICT (province_id, name) DO NOTHING;

-- Insert some mock citizens
-- For this mock, we will store passwords as plain text 'password123' to make it easy to test, 
-- or you can hash them in a real app.
INSERT INTO mock_citizens (ci, full_name, municipality_id, password_hash, role_id) VALUES
('1234567', 'Juan Perez', (SELECT id FROM municipalities WHERE name = 'La Paz'), 'password123', 1),
('7654321', 'Maria Gomez', (SELECT id FROM municipalities WHERE name = 'Santa Cruz de la Sierra'), 'password123', 2),
('1122334', 'Carlos Lopez', (SELECT id FROM municipalities WHERE name = 'Cochabamba'), 'password123', 3)
ON CONFLICT (ci) DO NOTHING;

-- Insert a demo election (only if there are none yet)
INSERT INTO elections (name, start_time, end_time, is_active, created_by)
SELECT 'Elección Presidencial 2027', NOW(), NOW() + INTERVAL '1 day', TRUE, '1122334'
WHERE NOT EXISTS (SELECT 1 FROM elections);

-- Link the demo candidates to every election with their party per election
-- (Voto en blanco no tiene partido).
INSERT INTO election_candidates (election_id, candidate_id, party)
SELECT e.id, cp.candidate_id, cp.party
FROM elections e
CROSS JOIN (
    VALUES ('1', 'Party X'), ('2', 'Party Y'), ('3', '')
) AS cp(candidate_id, party)
ON CONFLICT (election_id, candidate_id) DO NOTHING;
