-- Rol con el que corre la API. No es dueño de las tablas y no puede saltarse
-- Row-Level Security: cada consulta queda limitada a la organización activa.
-- En AWS se crea igual en Aurora (ver docs/ARCHITECTURE.md).
CREATE ROLE ladder_app LOGIN PASSWORD 'ladder_app_dev' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE ladder TO ladder_app;
