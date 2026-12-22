-- Convocatorias (vacantes y solicitudes de cotización).
-- `data` guarda el objeto completo con la misma forma que tenía vacantesData.js
-- (title, subTitle, antecedentes, items, cronograma, postulacion, ...).
-- Las columnas aparte son las que se usan para filtrar y ordenar.

CREATE TABLE IF NOT EXISTS convocatorias (
  id          TEXT PRIMARY KEY,                       -- slug de la URL: /vacantes/<id>
  tipo        TEXT NOT NULL CHECK (tipo IN ('vacante', 'cotizacion')),
  activa      INTEGER NOT NULL DEFAULT 0,             -- 1 = visible en /vacantes (antes isActive)
  destacada   INTEGER NOT NULL DEFAULT 0,             -- antes highlighted
  orden       INTEGER NOT NULL DEFAULT 0,             -- menor = aparece primero
  data        TEXT NOT NULL CHECK (json_valid(data)),
  creado      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  actualizado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_convocatorias_lista ON convocatorias (activa, orden);
