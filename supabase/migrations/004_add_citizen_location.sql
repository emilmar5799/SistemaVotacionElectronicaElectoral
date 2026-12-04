-- 004_add_citizen_location.sql
-- Reemplaza el campo department (texto libre) por municipality_id,
-- la ubicación completa (país/provincia/departamento/municipio) se deriva por FK.

-- Eliminar el viejo campo de texto
ALTER TABLE mock_citizens DROP COLUMN IF EXISTS department;

-- Nueva referencia al municipio
ALTER TABLE mock_citizens ADD COLUMN IF NOT EXISTS municipality_id INTEGER REFERENCES municipalities(id);

-- Vincular a los ciudadanos de prueba existentes
UPDATE mock_citizens
SET municipality_id = (
    SELECT m.id
    FROM municipalities m
    JOIN provinces p ON m.province_id = p.id
    JOIN departments d ON p.department_id = d.id
    WHERE m.name = 'La Paz' AND d.name = 'La Paz'
)
WHERE ci = '1234567';

UPDATE mock_citizens
SET municipality_id = (
    SELECT m.id
    FROM municipalities m
    JOIN provinces p ON m.province_id = p.id
    JOIN departments d ON p.department_id = d.id
    WHERE m.name = 'Santa Cruz de la Sierra' AND d.name = 'Santa Cruz'
)
WHERE ci = '7654321';

UPDATE mock_citizens
SET municipality_id = (
    SELECT m.id
    FROM municipalities m
    JOIN provinces p ON m.province_id = p.id
    JOIN departments d ON p.department_id = d.id
    WHERE m.name = 'Cochabamba' AND d.name = 'Cochabamba'
)
WHERE ci = '1122334';