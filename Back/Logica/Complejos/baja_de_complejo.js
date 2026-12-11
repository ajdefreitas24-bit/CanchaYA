const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { autenticacion } = require("../Usuarios/autenticacion");
const { AgendaDeReservas } = require("../Reservas/agenda_de_reservas");
const { CalculadoraDeComisiones } = require("../Pagos/calculadora_de_comisiones");

/**
 * Historia «Eliminar registro» (épica Complejos, Sprint 2). Actor: Dueño del complejo.
 * El dueño da de baja su complejo en CanchaYA. Para confirmar escribe su contraseña.
 * Reglas: no puede tener reservas activas ni comisiones sin pagar (de meses terminados),
 * ni reservas confirmadas en el mes en curso (esa comisión se cobra a fin de mes).
 * Se borran sus canchas (con sus horarios) y se cierran las sesiones del dueño y sus encargados.
 * Las cuentas se conservan solo para el historial de reservas y comisiones, pero ya no pueden entrar.
 */
class BajaDeComplejo extends LogicaBase {
  constructor(database) {
    super(database);
    this.autenticacion = autenticacion;                       // composición: revisa la contraseña
    this.agenda = new AgendaDeReservas(database);             // composición: reservas activas
    this.comisiones = new CalculadoraDeComisiones(database);  // composición: deudas con CanchaYA
  }

  /** Devuelve por qué no se puede dar de baja, o null si se puede. */
  impedimento(complejoId, hoy) {
    const activas = this.agenda.contarDeComplejo(complejoId, hoy);
    if (activas > 0) {
      return `Tu complejo tiene ${activas} ${activas === 1 ? "reserva activa" : "reservas activas"}; atiéndelas antes de eliminar el registro.`;
    }
    this.comisiones.generarPendientes(hoy);
    const deudas = this.comisiones.buscar({ complejoId, estados: ["Pendiente", "En revisión"] });
    if (deudas.length > 0) {
      return `Tienes ${deudas.length} ${deudas.length === 1 ? "comisión sin pagar" : "comisiones sin pagar"}; págalas antes de eliminar el registro.`;
    }
    if (this.comisiones.mesEnCurso(complejoId, hoy).montoUsd > 0) {
      return "Este mes tienes reservas confirmadas; podrás eliminar el registro cuando pagues la comisión del mes.";
    }
    return null;
  }

  /** Da de baja el complejo, todo o nada. */
  darDeBaja(complejoId, motivo) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.prepare("INSERT INTO complejos_eliminados (usuario_id, motivo) VALUES (?, ?)").run(complejoId, motivo || null);
      this.db.prepare("DELETE FROM horarios_bloqueados WHERE cancha_id IN (SELECT id FROM canchas WHERE complejo_id = ?)").run(complejoId);
      this.db.prepare("DELETE FROM canchas WHERE complejo_id = ?").run(complejoId); // sus horarios se borran en cascada
      this.db.prepare(`
        DELETE FROM sesiones WHERE usuario_id = ? OR usuario_id IN (SELECT usuario_id FROM encargados WHERE complejo_id = ?)
      `).run(complejoId, complejoId);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  // Acción «eliminarRegistroDeComplejo» de la API (POST /api, ver Back/API/api.js).
  atenderEliminarRegistro(req, res) {
    const { password, motivo } = req.body || {};
    // 1. Confirmar con la contraseña.
    if (typeof password !== "string" || !this.autenticacion.autenticarUsuario(req.usuario.correo, password)) {
      return res.status(400).json({ error: "La contraseña no es correcta." });
    }
    // 2. Revisar que no queden reservas ni deudas.
    const impedimento = this.impedimento(req.complejoId, this.servidor.fechaLocal());
    if (impedimento) return res.status(409).json({ error: impedimento });
    // 3. Dar de baja.
    this.darDeBaja(req.complejoId, typeof motivo === "string" ? motivo.trim().slice(0, 300) : "");
    this.servidor.limpiarCookieSesion(res, req);
    res.json({ mensaje: "Tu complejo se eliminó de CanchaYA. Gracias por haber trabajado con nosotros." });
  }
}

module.exports = { BajaDeComplejo };
