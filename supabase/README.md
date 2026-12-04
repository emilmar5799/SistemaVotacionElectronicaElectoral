# Ubicación electoral

El padrón mantiene `municipality_id` (municipio → provincia → departamento → país).
La migración `migrations/009_electoral_locations.sql` agrega `localities` (localidad dentro del municipio), `electoral_precincts` (recinto dentro de la localidad) y `mock_citizens.precinct_id`.

En bases existentes, ejecutar la migración 009 antes de iniciar el frontend actualizado. Para instalaciones nuevas, `schema.sql` ya incluye estas estructuras. Los electores anteriores conservan su municipio y quedan sin localidad ni recinto hasta ser asignados por el administrador. No se generan localidades ni recintos ficticios a partir del nombre del municipio.

El administrador puede crear, renombrar o eliminar localidades y recintos en **Administración → Ubicación electoral** y asignar recintos en **Administrar Usuarios**. Al asignar un recinto se actualiza el municipio del elector a la rama correspondiente. El panel de jurado muestra participación agrupada por ubicación actual; el voto cifrado no se desglosa por candidato y recinto.

## Resultados departamentales y datos de demostración

Ejecutar también `migrations/010_vote_geography.sql` antes de actualizar el backend. Al confirmar cada voto nuevo, el backend registra en `vote_geography` el departamento capturado antes de votar, el ID del candidato y el ID del voto en el contrato configurado. La interfaz solo consulta agregados; los votos existentes **no se atribuyen retrospectivamente** a la nueva ubicación del ciudadano y continúan en el total nacional on-chain.

En `frontend/`, `npm run seed:demo` aplica las migraciones 009 y 010 y carga `seed/demo-padron.json`, sin borrar datos ni emitir votos. Puede ejecutarse varias veces. Las credenciales de las cuatro cuentas de prueba figuran en `CREDENCIALES_DEMO.md` en la raíz.

Para simular una importación real, acceder como administrador a **Ubicación electoral → Importar padrón en lote** y cargar un `.json` (array u objeto `{ "electores": [...] }`) o `.xlsx` con encabezados **CI, Nombre, Departamento, Municipio, Localidad, Recinto** y opcionalmente **Provincia**. Hasta 5000 electores / 5 MB. Los electores existentes conservan contraseña y rol; los nuevos reciben contraseñas aleatorias descargables una vez al importar. El CI debe ser texto en Excel para no perder ceros iniciales. El archivo de ejemplo del seeder también puede importarse desde el panel.

El mapa usa límites departamentales de GeoBolivia a través de geoBoundaries gbOpen (dominio público), simplificados y servidos con caché por `/api/bolivia-map`.
En **Ver Resultados en Vivo** se elige una elección en el selector del mapa; al seleccionar un departamento se ven sus totales y líder, o un empate si corresponde. La vista se refresca cada 15 segundos mientras la pestaña está visible.
