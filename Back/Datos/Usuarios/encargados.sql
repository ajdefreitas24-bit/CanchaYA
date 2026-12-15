-- Encargados de cada complejo (Sprint 2). La cuenta del encargado está en «usuarios»
-- con tipo 'encargado'; esta tabla dice a qué complejo pertenece. La crea el dueño.
CREATE TABLE IF NOT EXISTS encargados (
  usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE, -- Cuenta del encargado.
  complejo_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, -- Cuenta del complejo donde trabaja.
  creado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP -- Fecha en que el dueño lo registró.
);

CREATE INDEX IF NOT EXISTS encargados_complejo_idx ON encargados (complejo_id);
