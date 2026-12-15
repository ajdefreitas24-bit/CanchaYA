const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { CalculadoraDeComisiones } = require("./calculadora_de_comisiones");

/**
 * Historia «Modificar pagos» (épica Pagos, Sprint 2). Actor: Administrador de CanchaYA.
 * El administrador revisa la referencia que mandó el dueño y cambia el pago:
 *  - «Pagada»: la referencia es correcta.
 *  - «Pendiente»: la referencia no sirve; la nota (obligatoria) le dice al dueño por qué.
 * También puede ajustar el monto (por ejemplo, por un descuento acordado); la nota es obligatoria.
 */
class EditorDePagos extends LogicaBase {
  constructor(database) {
    super(database);
    this.calculadora = new CalculadoraDeComisiones(database); // composición: busca la comisión
  }

  /** Revisa el cambio pedido; devuelve el primer error o null. */
  validar({ estado, montoUsd, nota }, comision) {
    const notaLimpia = typeof nota === "string" ? nota.trim() : "";
    if (!["Pagada", "Pendiente"].includes(estado)) return "Elige el nuevo estado: Pagada o Pendiente.";
    if (comision.estado === "Pagada" && estado === "Pagada" && montoUsd === undefined) return "Esta comisión ya está pagada.";
    if (estado === "Pagada" && comision.estado === "Pendiente" && !comision.referenciaNumero && notaLimpia.length < 3) {
      return "Esta comisión no tiene referencia; escribe una nota que explique cómo se pagó.";
    }
    if (estado === "Pendiente" && notaLimpia.length < 3) return "Escribe la nota para el dueño (por qué la referencia no es válida).";
    if (montoUsd !== undefined && montoUsd !== null && montoUsd !== "") {
      const monto = Number(montoUsd);
      if (!Number.isFinite(monto) || monto < 0 || monto > 1000000) return "El monto debe ser un número mayor o igual a 0.";
      if (monto !== comision.montoUsd && notaLimpia.length < 3) return "Escribe una nota que explique el ajuste del monto.";
    }
    if (notaLimpia.length > 300) return "La nota no puede pasar de 300 caracteres.";
    return null;
  }

  guardar(comision, { estado, montoUsd, nota }) {
    const monto = montoUsd === undefined || montoUsd === null || montoUsd === "" ? comision.montoUsd : Math.round(Number(montoUsd) * 100) / 100;
    const limpiarReferencia = estado === "Pendiente";
    this.db.prepare(`
      UPDATE comisiones
      SET estado = ?, monto_usd = ?, nota_admin = ?, revisada_en = CURRENT_TIMESTAMP,
        referencia_numero = CASE WHEN ? THEN NULL ELSE referencia_numero END,
        referencia_imagen = CASE WHEN ? THEN NULL ELSE referencia_imagen END
      WHERE id = ?
    `).run(estado, monto, typeof nota === "string" && nota.trim() ? nota.trim() : comision.notaAdmin,
      limpiarReferencia ? 1 : 0, limpiarReferencia ? 1 : 0, comision.id);
  }

  // Acción «modificarPago» de la API (POST /api, ver Back/API/api.js). Solo el administrador.
  atenderModificar(req, res) {
    const datos = req.body || {};
    const comision = this.calculadora.buscarPorId(datos.id);
    if (!comision) return res.status(404).json({ error: "No se encontró ese pago." });
    const error = this.validar(datos, comision);
    if (error) return res.status(400).json({ error });
    this.guardar(comision, datos);
    res.json({ mensaje: "El pago se modificó.", comision: this.calculadora.buscarPorId(comision.id) });
  }
}

module.exports = { EditorDePagos };
