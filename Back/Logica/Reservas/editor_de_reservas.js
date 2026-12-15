const crypto = require("node:crypto");
const { LogicaBase } = require("../Pantalla_principal/logica_base");

/**
 * Historia «Modificar reserva» (épica Reservas, Sprint 2). Actor: Encargado del complejo
 * (el dueño también puede). El encargado ve las reservas que recibe su complejo y puede
 * moverlas a otro día u otras horas de la misma cancha (por ejemplo, si la cancha está en mantenimiento).
 * Reglas: solo reservas confirmadas, de hoy en adelante y no canceladas ni eliminadas;
 * se mantiene la MISMA cantidad de horas (así el pago del jugador no cambia);
 * las horas nuevas deben estar registradas y libres; el motivo es obligatorio y lo ve el jugador.
 */
class EditorDeReservas extends LogicaBase {
  /** Reservas confirmadas y vigentes del complejo (la lista «Reservas recibidas»). */
  listarRecibidas(complejoId, hoy) {
    return this.db.prepare(`
      SELECT r.id, r.cancha_id, r.cancha_json, r.fecha, r.horarios_json, r.jugador_json, d.decidida_en,
        (SELECT motivo FROM reservas_modificadas m WHERE m.reserva_id = r.id ORDER BY m.modificada_en DESC LIMIT 1) AS ultimo_cambio
      FROM reservas r
      JOIN decisiones_reserva d ON d.reserva_id = r.id AND d.estado = 'confirmada'
      WHERE r.complejo_id = ? AND r.fecha >= ?
        AND NOT EXISTS (SELECT 1 FROM cancelaciones_reserva c WHERE c.reserva_id = r.id)
        AND NOT EXISTS (SELECT 1 FROM reservas_eliminadas e WHERE e.reserva_id = r.id)
      ORDER BY r.fecha, r.horarios_json
    `).all(complejoId, hoy).map((fila) => ({
      id: fila.id,
      canchaId: fila.cancha_id,
      cancha: JSON.parse(fila.cancha_json),
      fecha: fila.fecha,
      horarios: JSON.parse(fila.horarios_json),
      jugador: fila.jugador_json ? JSON.parse(fila.jugador_json) : null,
      confirmadaEn: fila.decidida_en,
      ultimoCambio: fila.ultimo_cambio
    }));
  }

  /** Una reserva recibida del complejo (null si no está en la lista). */
  buscarRecibida(reservaId, complejoId, hoy) {
    return this.listarRecibidas(complejoId, hoy).find((reserva) => reserva.id === reservaId) || null;
  }

  /** Revisa fecha, horas y motivo; devuelve el primer error o null. */
  validar({ fecha, horarios, motivo }, reserva, servidor) {
    const fechaValida = servidor.parsearFecha(fecha);
    if (!fechaValida || servidor.diasDesdeHoy(fechaValida) < 0 || servidor.diasDesdeHoy(fechaValida) > 30) {
      return "La nueva fecha debe estar entre hoy y los próximos 30 días.";
    }
    if (!Array.isArray(horarios) || horarios.length === 0 || new Set(horarios).size !== horarios.length
      || !horarios.every((hora) => typeof hora === "string")) {
      return "Selecciona las nuevas horas.";
    }
    if (horarios.length !== reserva.horarios.length) {
      return `Debes elegir ${reserva.horarios.length} ${reserva.horarios.length === 1 ? "hora" : "horas"}, igual que la reserva original.`;
    }
    if (typeof motivo !== "string" || motivo.trim().length < 3 || motivo.trim().length > 300) {
      return "Escribe el motivo del cambio (entre 3 y 300 caracteres).";
    }
    return null;
  }

  /**
   * Mueve la reserva dentro de una transacción: suelta sus horas viejas, revisa que las
   * nuevas estén registradas y libres, las aparta y guarda el cambio. Devuelve un error o null.
   */
  mover(reserva, { fecha, horarios, motivo }, usuarioId, servidor) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.prepare("DELETE FROM horarios_bloqueados WHERE reserva_id = ?").run(reserva.id);
      const registradas = new Set(servidor.api.verHorarios.horariosDisponibles(fecha, { id: reserva.canchaId }).map((h) => h.inicio));
      const ocupada = this.db.prepare("SELECT 1 FROM horarios_bloqueados WHERE cancha_id = ? AND fecha = ? AND hora_inicio = ?");
      const noDisponible = horarios.find((hora) => !registradas.has(hora) || ocupada.get(reserva.canchaId, fecha, hora));
      if (noDisponible) {
        this.db.exec("ROLLBACK");
        return `La hora ${noDisponible} no está disponible en esa fecha.`;
      }
      const apartar = this.db.prepare(`
        INSERT INTO horarios_bloqueados (cancha_id, fecha, hora_inicio, reserva_id, Bloqueado) VALUES (?, ?, ?, ?, 1)
      `);
      for (const hora of horarios) apartar.run(reserva.canchaId, fecha, hora, reserva.id);
      this.db.prepare("UPDATE reservas SET fecha = ?, horarios_json = ? WHERE id = ?")
        .run(fecha, JSON.stringify([...horarios].sort()), reserva.id);
      this.db.prepare(`
        INSERT INTO reservas_modificadas (id, reserva_id, modificada_por, fecha_anterior, horarios_anteriores_json, motivo)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(crypto.randomUUID(), reserva.id, usuarioId, reserva.fecha, JSON.stringify(reserva.horarios), motivo.trim());
      this.db.exec("COMMIT");
      return null;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  // Acción «listarReservasRecibidas» de la API (POST /api, ver Back/API/api.js).
  atenderListarRecibidas(req, res) {
    res.json({ reservas: this.listarRecibidas(req.complejoId, this.servidor.fechaLocal()) });
  }

  // Acción «modificarReserva» de la API (POST /api, ver Back/API/api.js).
  atenderModificarReserva(req, res) {
    const servidor = this.servidor;
    const datos = req.body || {};
    // 1. La reserva debe estar entre las recibidas por el complejo.
    const reserva = this.buscarRecibida(datos.id, req.complejoId, servidor.fechaLocal());
    if (!reserva) {
      return res.status(404).json({ error: "No se encontró esa reserva entre las reservas confirmadas de tu complejo." });
    }
    // 2. Validar los datos nuevos.
    const error = this.validar(datos, reserva, servidor);
    if (error) return res.status(400).json({ error });
    // 3. Mover la reserva a las horas nuevas.
    const choque = this.mover(reserva, datos, req.usuario.id, servidor);
    if (choque) return res.status(409).json({ error: choque });
    res.json({
      mensaje: "La reserva se modificó. El jugador verá el cambio y el motivo en sus reservaciones.",
      reserva: this.buscarRecibida(reserva.id, req.complejoId, servidor.fechaLocal())
    });
  }
}

module.exports = { EditorDeReservas };
