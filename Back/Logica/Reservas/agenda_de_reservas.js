const { LogicaBase } = require("../Pantalla_principal/logica_base");

/**
 * Base común del Sprint 2: responde «¿hay reservas activas?» para varias historias
 * (Eliminar cancha, Modificar horario, Eliminar horario, Eliminar registro).
 * Una reserva está ACTIVA si es de hoy en adelante y no fue denegada, cancelada ni
 * eliminada, y no es un apartado temporal que ya venció.
 */
class AgendaDeReservas extends LogicaBase {
  /** Condición SQL de «reserva activa» (r = reservas). */
  condicionActiva() {
    return `
      r.fecha >= ?
      AND NOT EXISTS (SELECT 1 FROM cancelaciones_reserva c WHERE c.reserva_id = r.id)
      AND NOT EXISTS (SELECT 1 FROM reservas_eliminadas e WHERE e.reserva_id = r.id)
      AND NOT EXISTS (SELECT 1 FROM decisiones_reserva d WHERE d.reserva_id = r.id AND d.estado = 'denegada')
      AND NOT (r.estado = 'formulario' AND r.vence_en <= ?)`;
  }

  /** Reservas activas de una cancha. */
  contarDeCancha(canchaId, hoy, ahora = Date.now()) {
    return this.db.prepare(`SELECT COUNT(*) AS total FROM reservas r WHERE r.cancha_id = ? AND ${this.condicionActiva()}`)
      .get(canchaId, hoy, ahora).total;
  }

  /** Reservas activas de todas las canchas de un complejo. */
  contarDeComplejo(complejoId, hoy, ahora = Date.now()) {
    return this.db.prepare(`SELECT COUNT(*) AS total FROM reservas r WHERE r.complejo_id = ? AND ${this.condicionActiva()}`)
      .get(complejoId, hoy, ahora).total;
  }

  /** Reservas activas que usan alguna hora dentro de un horario (cancha, fecha, de inicio a fin). */
  contarDentroDeHorario({ canchaId, fecha, horaInicio, horaFin }, hoy, ahora = Date.now()) {
    return this.db.prepare(`
      SELECT COUNT(DISTINCT r.id) AS total
      FROM horarios_bloqueados b
      JOIN reservas r ON r.id = b.reserva_id
      WHERE b.cancha_id = ? AND b.fecha = ? AND b.hora_inicio >= ? AND b.hora_inicio < ?
        AND ${this.condicionActiva()}
    `).get(canchaId, fecha, horaInicio, horaFin, hoy, ahora).total;
  }
}

module.exports = { AgendaDeReservas };
