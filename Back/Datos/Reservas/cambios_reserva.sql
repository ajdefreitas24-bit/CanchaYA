-- Cambios que el encargado del complejo hace a las reservas recibidas (Sprint 2).
CREATE TABLE IF NOT EXISTS reservas_modificadas (
  id TEXT PRIMARY KEY, -- Identificador del cambio.
  reserva_id TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE, -- Reserva que se cambió.
  modificada_por TEXT NOT NULL REFERENCES usuarios(id), -- Cuenta (encargado o dueño) que la cambió.
  fecha_anterior TEXT NOT NULL, -- Día que tenía antes.
  horarios_anteriores_json TEXT NOT NULL, -- Horas que tenía antes.
  motivo TEXT NOT NULL, -- Por qué se cambió; lo ve el jugador.
  modificada_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reservas_eliminadas (
  reserva_id TEXT PRIMARY KEY REFERENCES reservas(id) ON DELETE CASCADE, -- Una eliminación por reserva.
  complejo_id TEXT NOT NULL REFERENCES usuarios(id), -- Complejo de la reserva.
  eliminada_por TEXT NOT NULL REFERENCES usuarios(id), -- Cuenta (encargado o dueño) que la eliminó.
  motivo TEXT NOT NULL, -- Por qué se eliminó; lo ve el jugador.
  eliminada_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
