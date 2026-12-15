const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { CalculadoraDeComisiones } = require("./calculadora_de_comisiones");

/**
 * Historia «Pagar comisión» (épica Pagos, Sprint 2). Actor: Dueño del complejo.
 * El dueño paga la comisión de un mes FUERA de CanchaYA (transferencia o pago móvil) y aquí
 * registra el número de referencia y la captura. La comisión pasa a «En revisión» hasta que
 * el administrador la revise con «Modificar pagos».
 */
class PagoDeComision extends LogicaBase {
  constructor(database) {
    super(database);
    this.calculadora = new CalculadoraDeComisiones(database); // composición: busca la comisión
  }

  /** Revisa la referencia; devuelve los errores por campo. */
  validar({ referenciaNumero, referencia }, servidor) {
    const errores = {};
    if (typeof referenciaNumero !== "string" || !/^[0-9]{4,20}$/.test(referenciaNumero.trim())) {
      errores.referenciaNumero = "Escribe el número de referencia (solo números, de 4 a 20 dígitos).";
    }
    if (!servidor.obtenerExtensionImagen(referencia)) {
      errores.referencia = "Adjunta la captura de la referencia (PNG, JPG o WEBP de máximo 5 MB).";
    }
    return errores;
  }

  registrarReferencia(comisionId, numero, imagen) {
    this.db.prepare(`
      UPDATE comisiones
      SET estado = 'En revisión', referencia_numero = ?, referencia_imagen = ?, enviada_en = CURRENT_TIMESTAMP
      WHERE id = ? AND estado = 'Pendiente'
    `).run(numero, imagen, comisionId);
  }

  // Acción «pagarComision» de la API (POST /api, ver Back/API/api.js). Solo el dueño.
  atenderPagar(req, res) {
    const datos = req.body || {};
    // 1. La comisión debe ser del complejo y estar pendiente.
    const comision = this.calculadora.buscarPorId(datos.id);
    if (!comision || comision.complejoId !== req.complejoId) {
      return res.status(404).json({ error: "No se encontró esa comisión en tu complejo." });
    }
    if (comision.estado !== "Pendiente") {
      return res.status(409).json({ error: `Esta comisión ya está ${comision.estado === "Pagada" ? "pagada" : "en revisión"}.` });
    }
    // 2. Validar la referencia.
    const errores = this.validar(datos, this.servidor);
    if (Object.keys(errores).length > 0) {
      return res.status(400).json({ error: "Revisa los datos del pago.", errores });
    }
    // 3. Registrar y dejarla en revisión.
    this.registrarReferencia(comision.id, datos.referenciaNumero.trim(), datos.referencia);
    res.json({
      mensaje: "Recibimos tu referencia. El administrador la revisará y verás el pago como «Pagada».",
      comision: this.calculadora.buscarPorId(comision.id)
    });
  }
}

module.exports = { PagoDeComision };
