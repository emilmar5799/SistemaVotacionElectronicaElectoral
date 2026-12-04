# Acceso de demostración

Ejecutar `npm run seed:demo` en `frontend/` para crear o actualizar estas cuentas de prueba:

| Rol | CI | Contraseña |
| --- | --- | --- |
| Administrador | `9000001` | `DemoAdmin2026!` |
| Jurado electoral | `9000002` | `DemoJurado2026!` |
| Votante A | `9000003` | `DemoVotanteA2026!` |
| Votante B | `9000004` | `DemoVotanteB2026!` |

El seeder también crea electores ficticios en los nueve departamentos (contraseña `DemoVotante2026!` para los CI `9000011` a `9000019`) y completa recintos de ciudadanos existentes que aún no tengan uno. Los nombres de localidades y recintos están marcados **(demostración)**: no representan recintos reales de la OEP. No se crean votos ni se borran los existentes.

La importación real del padrón se realiza desde **Administración → Ubicación electoral → Importar padrón en lote**, usando JSON o XLSX. El archivo de ejemplo del seeder está en `supabase/seed/demo-padron.json`. Los CI de Excel deben estar formateados como **texto** para conservar ceros iniciales. Los nuevos electores reciben una contraseña aleatoria, descargable al terminar la importación; los existentes conservan su contraseña y rol.
