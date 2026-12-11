const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { EditorDeReservas } = require("./editor_de_reservas");

/**
 * Historia «Eliminar reserva» (épica Reservas, Sprint 2). Actor: Encargado del complejo
 * (el dueño también puede). Quita una reserva recibida que ya no se puede atender
 * (por ejemplo, una reserva duplicada o la cancha dañada). Las horas quedan libres,
 * la reserva no cuenta para la comisión del 10 % y el jugador ve el motivo en sus reservaciones.
 */
class EliminadorDeReservas extends LogicaBase {
  constructor(database) {
    super(database);
    this.reservasRecibidas = new EditorDeReservas(database); // composición: misma lista de reservas recibidas
  }

  validarMotivo(motivo) {
    return typeof motivo === "string" && motivo.trim().length >= 3 && motivo.trim().length <= 300;
  }

  /** Registra la eliminación y libera las horas, todo o nada. */
  eliminar(reserva, complejoId, usuarioId, motivo) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.prepare(`
        INSERT INTO reservas_eliminadas (reserva_id, complejo_id, eliminada_por, motivo) VALUES (?, ?, ?, ?)
      `).run(reserva.id, complejoId, usuarioId, motivo.trim());
      this.db.prepare("DELETE FROM horarios_bloqueados WHERE reserva_id = ?").run(reserva.id);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  // Acción «eliminarReserva» de la API (POST /api, ver Back/API/api.js).
  atenderEliminarReserva(req, res) {
    const { id, motivo } = req.body || {};
    // 1. La reserva debe estar entre las recibidas por el complejo.
    const reserva = this.reservasRecibidas.buscarRecibida(id, req.complejoId, this.servidor.fechaLocal());
    if (!reserva) {
      return res.status(404).json({ error: "No se encontró esa reserva entre las reservas confirmadas de tu complejo." });
    }
    // 2. El motivo es obligatorio.
    if (!this.validarMotivo(motivo)) {
      return res.status(400).json({ error: "Escribe el motivo de la eliminación (entre 3 y 300 caracteres)." });
    }
    // 3. Eliminar y liberar las horas.
    this.eliminar(reserva, req.complejoId, req.usuario.id, motivo);
    res.json({ mensaje: "La reserva se eliminó y sus horas quedaron libres." });
  }
}

module.exports = { EliminadorDeReservas };
