-- Comisión mensual de cada complejo (Sprint 2): CanchaYA cobra el 10 % de las reservas
-- confirmadas de cada mes. El pago se hace fuera del sistema; aquí solo se registra la referencia.
CREATE TABLE IF NOT EXISTS comisiones (
  id TEXT PRIMARY KEY, -- Identificador de la comisión.
  complejo_id TEXT NOT NULL REFERENCES usuarios(id), -- Complejo que debe pagarla.
  periodo TEXT NOT NULL, -- Mes cobrado, en formato AAAA-MM.
  cantidad_reservas INTEGER NOT NULL, -- Reservas confirmadas de ese mes.
  total_reservas_usd REAL NOT NULL, -- Suma del precio de esas reservas.
  monto_usd REAL NOT NULL, -- Lo que debe pagar (10 % del total, o el monto que ajustó el administrador).
  estado TEXT NOT NULL DEFAULT 'Pendiente'
    CHECK (estado IN ('Pendiente', 'En revisión', 'Pagada')), -- Lo cambian el dueño (paga) y el administrador.
  referencia_numero TEXT, -- Número de la transferencia o pago móvil que informa el dueño.
  referencia_imagen TEXT, -- Captura de la referencia (data URL).
  enviada_en TEXT, -- Cuándo el dueño informó el pago.
  revisada_en TEXT, -- Cuándo el administrador la modificó por última vez.
  nota_admin TEXT, -- Motivo del administrador al rechazar una referencia o ajustar el monto.
  generada_en TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, -- Cuándo se calculó.
  UNIQUE (complejo_id, periodo)
);

CREATE INDEX IF NOT EXISTS comisiones_estado_idx ON comisiones (estado, periodo);
