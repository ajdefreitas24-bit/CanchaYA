const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { autenticacion } = require("../Usuarios/autenticacion");

/**
 * Historia «Consultar estado de solicitud» (épica Complejos, Sprint 2). Actor: Dueño del complejo.
 * Mientras su complejo no está aprobado, el dueño no puede iniciar sesión. Con esta historia
 * escribe su correo y contraseña y ve en qué va su solicitud: pendiente, aprobada o rechazada
 * (con el motivo), y las fechas en que la envió y en que el administrador la revisó.
 */
class ConsultaDeSolicitud extends LogicaBase {
  constructor(database) {
    super(database);
    this.autenticacion = autenticacion; // composición: revisa correo y contraseña
  }

  /** Datos de la solicitud del complejo (null si la cuenta no tiene solicitud). */
  buscarSolicitud(usuarioId) {
    const fila = this.db.prepare(`
      SELECT u.nombre, c.rif, c.zona, c.estado, c.motivo_rechazo, c.solicitado_en, c.revisado_en,
        EXISTS (SELECT 1 FROM complejos_eliminados e WHERE e.usuario_id = c.usuario_id) AS eliminado
      FROM complejos c JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.usuario_id = ?
    `).get(usuarioId);
    if (!fila) return null;
    return {
      nombreComplejo: fila.nombre,
      rif: fila.rif,
      zona: fila.zona,
      estado: fila.eliminado ? "Registro eliminado" : fila.estado,
      motivoRechazo: fila.motivo_rechazo || null,
      solicitadoEn: fila.solicitado_en,
      revisadoEn: fila.revisado_en || null,
      siguientePaso: this.siguientePaso(fila)
    };
  }

  /** Qué debe hacer el dueño según el estado. */
  siguientePaso(fila) {
    if (fila.eliminado) return "Tu complejo ya no está en CanchaYA.";
    if (fila.estado === "Aprobado") return "Ya puedes iniciar sesión y publicar tus canchas.";
    if (fila.estado === "Rechazado") return "Revisa el motivo. Puedes escribir a CanchaYA para corregir los datos.";
    return "El administrador todavía no la revisa. Vuelve a consultar más tarde.";
  }

  // Acción «consultarEstadoDeSolicitud» de la API (POST /api, ver Back/API/api.js). No necesita sesión.
  atenderConsultar(req, res) {
    const { correo, password } = req.body || {};
    const correoLimpio = typeof correo === "string" ? correo.trim().toLowerCase() : "";
    const cuenta = typeof password === "string" && correoLimpio ? this.autenticacion.autenticarUsuario(correoLimpio, password) : null;
    if (!cuenta) {
      return res.status(400).json({ error: "El correo o la contraseña no son correctos." });
    }
    const solicitud = cuenta.tipo === "complejo" ? this.buscarSolicitud(cuenta.id) : null;
    if (!solicitud) {
      return res.status(404).json({ error: "Esa cuenta no tiene una solicitud de complejo." });
    }
    res.json({ solicitud });
  }
}

module.exports = { ConsultaDeSolicitud };
