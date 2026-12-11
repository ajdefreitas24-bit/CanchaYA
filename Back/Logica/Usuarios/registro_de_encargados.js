const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { Encargado } = require("../../Datos/Usuarios/encargado");
const { autenticacion } = require("./autenticacion");

/**
 * Base común del Sprint 2: el dueño del complejo registra a su encargado.
 * No es una historia del backlog; hace falta para que el actor «Encargado del complejo»
 * pueda entrar al sistema y hacer sus historias (horarios y reservas recibidas).
 */
class RegistroDeEncargados extends LogicaBase {
  constructor(database) {
    super(database);
    this.autenticacion = autenticacion; // composición: crea la cuenta con contraseña cifrada
  }

  /** Revisa nombre, correo y contraseña; devuelve los errores por campo. */
  validar({ nombre, correo, password }) {
    const errores = {};
    const nombreLimpio = typeof nombre === "string" ? nombre.trim() : "";
    const correoLimpio = typeof correo === "string" ? correo.trim().toLowerCase() : "";
    if (nombreLimpio.length < 2 || nombreLimpio.length > 80) errores.nombre = "El nombre debe tener entre 2 y 80 caracteres.";
    if (correoLimpio.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) errores.correo = "Escribe un correo electrónico válido.";
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      errores.password = "La contraseña debe tener entre 8 y 128 caracteres.";
    }
    return { errores, datos: { nombre: nombreLimpio, correo: correoLimpio, password } };
  }

  /** Lista los encargados de un complejo, del más nuevo al más viejo. */
  listar(complejoId) {
    return this.db.prepare(`
      SELECT u.id, u.nombre, u.correo, e.complejo_id, e.creado_en
      FROM encargados e JOIN usuarios u ON u.id = e.usuario_id
      WHERE e.complejo_id = ?
      ORDER BY e.creado_en DESC, u.nombre
    `).all(complejoId).map((fila) => Encargado.desdeFila(fila));
  }

  /** Crea la cuenta del encargado y la liga al complejo (todo o nada). */
  registrar(complejoId, datos) {
    this.db.exec("BEGIN");
    try {
      const cuenta = this.autenticacion.crearUsuario({ ...datos, tipo: "encargado" });
      this.db.prepare("INSERT INTO encargados (usuario_id, complejo_id) VALUES (?, ?)").run(cuenta.id, complejoId);
      this.db.exec("COMMIT");
      return new Encargado({ ...cuenta, complejoId });
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  // Acción «listarEncargados» de la API (POST /api, ver Back/API/api.js). Solo el dueño.
  atenderListarEncargados(req, res) {
    res.json({ encargados: this.listar(req.complejoId) });
  }

  // Acción «registrarEncargado» de la API (POST /api, ver Back/API/api.js). Solo el dueño.
  atenderRegistrarEncargado(req, res) {
    const estado = this.db.prepare("SELECT estado FROM complejos WHERE usuario_id = ?").get(req.complejoId)?.estado;
    if (estado && estado !== "Aprobado") {
      return res.status(403).json({ error: "Tu complejo todavía no está aprobado." });
    }
    const { errores, datos } = this.validar(req.body || {});
    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los datos del encargado.", errores });
    }
    try {
      res.status(201).json({ encargado: this.registrar(req.complejoId, datos) });
    } catch (error) {
      if (error.message.includes("UNIQUE constraint failed: usuarios.correo")) {
        return res.status(409).json({ error: "Ya existe una cuenta con ese correo.", errores: { correo: "Ese correo ya está registrado." } });
      }
      throw error;
    }
  }
}

module.exports = { RegistroDeEncargados };
