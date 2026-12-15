-- Complejos que el dueño dio de baja con «Eliminar registro» (Sprint 2). La cuenta no se borra
-- para conservar el historial de reservas y comisiones, pero ya no puede iniciar sesión.
CREATE TABLE IF NOT EXISTS complejos_eliminados (
  usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id), -- Cuenta del complejo dado de baja.
  motivo TEXT, -- Motivo opcional que escribe el dueño.
  eliminado_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
