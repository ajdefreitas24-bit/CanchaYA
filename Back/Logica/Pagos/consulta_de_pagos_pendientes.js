const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { CalculadoraDeComisiones } = require("./calculadora_de_comisiones");

/**
 * Historia «Consultar pagos pendientes» (épica Pagos, Sprint 2). Actor: Dueño del complejo.
 * El dueño ve cuánto le debe a CanchaYA: las comisiones de meses terminados que no ha pagado,
 * las que están en revisión, lo que va acumulando en el mes en curso y su historial de pagos.
 */
class ConsultaDePagosPendientes extends LogicaBase {
  constructor(database) {
    super(database);
    this.calculadora = new CalculadoraDeComisiones(database); // composición: cálculo automático del 10 %
  }

  /** Arma el resumen de pagos del complejo. */
  resumen(complejoId, hoy) {
    this.calculadora.generarPendientes(hoy);
    const todas = this.calculadora.buscar({ complejoId });
    const pendientes = todas.filter((comision) => comision.estado === "Pendiente");
    return {
      porcentaje: this.calculadora.porcentaje * 100,
      totalPendienteUsd: Math.round(pendientes.reduce((suma, comision) => suma + comision.montoUsd, 0) * 100) / 100,
      pendientes,
      enRevision: todas.filter((comision) => comision.estado === "En revisión"),
      pagadas: todas.filter((comision) => comision.estado === "Pagada"),
      mesEnCurso: this.calculadora.mesEnCurso(complejoId, hoy)
    };
  }

  // Acción «consultarPagosPendientes» de la API (POST /api, ver Back/API/api.js). Solo el dueño.
  atenderConsultar(req, res) {
    res.json(this.resumen(req.complejoId, this.servidor.fechaLocal()));
  }
}

module.exports = { ConsultaDePagosPendientes };
