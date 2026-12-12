const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { ValidadorDeCanchas } = require("./validador_de_canchas");
const { AgendaDeReservas } = require("../Reservas/agenda_de_reservas");

/**
 * Historia «Eliminar cancha» (épica Canchas, Sprint 2). Actor: Dueño del complejo.
 * El dueño quita una cancha que ya no ofrece. Se borran la cancha y todos sus horarios
 * (la tabla horarios tiene ON DELETE CASCADE) y deja de salir en las búsquedas.
 * No se puede eliminar si tiene reservas activas de hoy en adelante.
 * Las reservas viejas no se pierden: cada una guarda su copia de la cancha (cancha_json).
 */
class EliminadorDeCanchas extends LogicaBase {
  constructor(database) {
    super(database);
    this.validador = new ValidadorDeCanchas(database); // composición: revisa el complejo
    this.agenda = new AgendaDeReservas(database);      // composición: cuenta las reservas activas
  }

  /** Busca la cancha solo entre las del complejo que inició sesión (null si no es suya). */
  buscarCanchaPropia(canchaId, complejoId) {
    if (typeof canchaId !== "string" || canchaId === "") return null;
    return this.db.prepare("SELECT id, nombre FROM canchas WHERE id = ? AND complejo_id = ?").get(canchaId, complejoId) || null;
  }

  /** Borra la cancha; sus horarios se borran solos por la relación ON DELETE CASCADE. */
  borrar(canchaId, complejoId) {
    this.db.prepare("DELETE FROM horarios_bloqueados WHERE cancha_id = ?").run(canchaId);
    this.db.prepare("DELETE FROM canchas WHERE id = ? AND complejo_id = ?").run(canchaId, complejoId);
  }

  // Elimina una cancha propia si no tiene reservas activas.
  // Acción «eliminarCancha» de la API (POST /api, ver Back/API/api.js).
  atenderEliminarCancha(req, res) {
    const servidor = this.servidor;
    const complejoId = req.complejoId;

    // 1. El complejo debe estar aprobado.
    if (!this.validador.complejoAprobado(this.validador.buscarComplejo(complejoId))) {
      return res.status(403).json({ error: "Tu complejo todavía no está aprobado." });
    }
    // 2. La cancha debe ser de este complejo.
    const cancha = this.buscarCanchaPropia(req.body?.id, complejoId);
    if (!cancha) {
      return res.status(404).json({ error: "No se encontró una cancha de este complejo con ese identificador." });
    }
    // 3. No puede tener reservas activas.
    const activas = this.agenda.contarDeCancha(cancha.id, servidor.fechaLocal());
    if (activas > 0) {
      return res.status(409).json({
        error: `La cancha tiene ${activas} ${activas === 1 ? "reserva activa" : "reservas activas"}; atiéndelas antes de eliminarla.`
      });
    }
    // 4. Borrar la cancha con sus horarios.
    this.borrar(cancha.id, complejoId);
    res.json({ eliminada: { id: cancha.id, nombre: cancha.nombre }, mensaje: `La cancha «${cancha.nombre}» se eliminó.` });
  }
}

module.exports = { EliminadorDeCanchas };
