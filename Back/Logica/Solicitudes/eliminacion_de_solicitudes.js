const { LogicaBase } = require("../Pantalla_principal/logica_base");

/**
 * Historia «Eliminar solicitudes» (épica Complejos, Sprint 2). Actor: Administrador de CanchaYA.
 * El administrador borra solicitudes de registro que no sirven (rechazadas, repetidas o falsas).
 * Regla: solo se borran solicitudes PENDIENTES o RECHAZADAS. Una solicitud aprobada ya es un
 * complejo que trabaja en CanchaYA y no se puede borrar desde aquí (el dueño usa «Eliminar registro»).
 * Al borrarla se elimina también la cuenta del complejo, así el correo y el RIF quedan libres.
 */
class EliminacionDeSolicitudes extends LogicaBase {
  /** La solicitud con su estado y nombre (null si no existe). */
  buscar(id) {
    if (typeof id !== "string" || id === "") return null;
    return this.db.prepare(`
      SELECT c.usuario_id AS id, u.nombre, c.estado FROM complejos c JOIN usuarios u ON u.id = c.usuario_id WHERE c.usuario_id = ?
    `).get(id) || null;
  }

  /** Borra la cuenta; la solicitud y las sesiones se borran en cascada. */
  borrar(id) {
    this.db.prepare("DELETE FROM usuarios WHERE id = ? AND tipo = 'complejo'").run(id);
  }

  // Acción «eliminarSolicitudDeComplejo» de la API (POST /api, ver Back/API/api.js). Solo el administrador.
  atenderEliminar(req, res) {
    const solicitud = this.buscar(req.body?.id);
    if (!solicitud) {
      return res.status(404).json({ error: "No se encontró esa solicitud." });
    }
    if (solicitud.estado === "Aprobado") {
      return res.status(409).json({ error: "No se puede eliminar una solicitud aprobada: ese complejo ya trabaja en CanchaYA." });
    }
    this.borrar(solicitud.id);
    res.json({ mensaje: `Se eliminó la solicitud de «${solicitud.nombre}».` });
  }
}

module.exports = { EliminacionDeSolicitudes };
