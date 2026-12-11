const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { CalculadoraDeComisiones } = require("./calculadora_de_comisiones");

/**
 * Historia «Ver pagos pendientes» (épica Pagos, Sprint 2). Actor: Administrador de CanchaYA.
 * El administrador controla, de forma automática, cuánto debe pagar cada complejo: ve todas
 * las comisiones sin pagar y las que tienen una referencia esperando revisión, con sus totales.
 */
class ConsultaDeCobros extends LogicaBase {
  constructor(database) {
    super(database);
    this.calculadora = new CalculadoraDeComisiones(database); // composición: cálculo automático del 10 %
  }

  sumar(comisiones) {
    return Math.round(comisiones.reduce((suma, comision) => suma + comision.montoUsd, 0) * 100) / 100;
  }

  /** Comisiones por cobrar de todos los complejos, separadas por estado. */
  resumen(hoy) {
    this.calculadora.generarPendientes(hoy);
    const enRevision = this.calculadora.buscar({ estados: ["En revisión"] });
    const pendientes = this.calculadora.buscar({ estados: ["Pendiente"] });
    return {
      enRevision,
      pendientes,
      totalEnRevisionUsd: this.sumar(enRevision),
      totalPendienteUsd: this.sumar(pendientes),
      complejosConDeuda: new Set([...enRevision, ...pendientes].map((comision) => comision.complejoId)).size
    };
  }

  // Acción «verPagosPendientes» de la API (POST /api, ver Back/API/api.js). Solo el administrador.
  atenderVerPendientes(req, res) {
    res.json(this.resumen(this.servidor.fechaLocal()));
  }
}

module.exports = { ConsultaDeCobros };
