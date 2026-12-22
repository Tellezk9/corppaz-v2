-- Registro de todo lo que se hace desde el panel /admin: quién, cuándo, qué y cómo estaba antes
-- (con "antes" se puede restaurar una convocatoria editada o eliminada por error).
CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  email TEXT NOT NULL,
  ip TEXT,
  accion TEXT NOT NULL CHECK (accion IN ('crear', 'editar', 'eliminar', 'publicar')),
  convocatoria_id TEXT,
  antes TEXT,
  despues TEXT
);

CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria (fecha);
CREATE INDEX IF NOT EXISTS idx_auditoria_convocatoria ON auditoria (convocatoria_id);
