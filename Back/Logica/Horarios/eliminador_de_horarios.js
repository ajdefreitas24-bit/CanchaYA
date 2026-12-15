const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { AgendaDeReservas } = require("../Reservas/agenda_de_reservas");

/**
 * Historia «Eliminar horario» (épica Horarios, Sprint 2). Actor: Encargado del complejo
 * (el dueño también puede). Quita un horario para que los jugadores ya no puedan reservar en él.
 * Reglas: el horario debe ser del complejo y no puede tener reservas activas.
 */
class EliminadorDeHorarios extends LogicaBase {
  constructor(database) {
    super(database);
    this.agenda = new AgendaDeReservas(database); // composición: cuenta reservas activas
  }

  /** Busca el horario solo entre los del complejo (null si no es suyo). */
  buscarHorarioPropio(horarioId, complejoId) {
    if (typeof horarioId !== "string" || horarioId === "") return null;
    return this.db.prepare(`
      SELECT h.id, h.cancha_id AS canchaId, h.fecha, h.hora_inicio AS horaInicio, h.hora_fin AS horaFin, c.nombre AS cancha
      FROM horarios h JOIN canchas c ON c.id = h.cancha_id
      WHERE h.id = ? AND c.complejo_id = ?
    `).get(horarioId, complejoId) || null;
  }

  borrar(horarioId) {
    this.db.prepare("DELETE FROM horarios WHERE id = ?").run(horarioId);
  }

  // Acción «eliminarHorario» de la API (POST /api, ver Back/API/api.js).
  atenderEliminarHorario(req, res) {
    // 1. El horario debe ser de este complejo.
    const horario = this.buscarHorarioPropio(req.body?.id, req.complejoId);
    if (!horario) {
      return res.status(404).json({ error: "No se encontró ese horario en tu complejo." });
    }
    // 2. No puede tener reservas activas.
    const reservas = this.agenda.contarDentroDeHorario(horario, this.servidor.fechaLocal());
    if (reservas > 0) {
      return res.status(409).json({
        error: `Este horario tiene ${reservas} ${reservas === 1 ? "reserva activa" : "reservas activas"}; no se puede eliminar.`
      });
    }
    // 3. Borrar.
    this.borrar(horario.id);
    res.json({
      mensaje: `Se eliminó el horario de ${horario.horaInicio} a ${horario.horaFin} del ${horario.fecha} (${horario.cancha}).`,
      eliminado: horario
    });
  }
}

module.exports = { EliminadorDeHorarios };
