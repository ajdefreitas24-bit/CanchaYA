const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { CalculadoraDeComisiones } = require("./calculadora_de_comisiones");

/**
 * Historia «Generar reporte de ingresos» (épica Pagos, Sprint 2). Actor: Administrador de CanchaYA.
 * Muestra cuánto ganó CanchaYA en un rango de meses: lo cobrado (comisiones pagadas) y lo
 * que falta por cobrar, mes por mes y complejo por complejo, con los totales.
 */
class ReporteDeIngresos extends LogicaBase {
  constructor(database) {
    super(database);
    this.calculadora = new CalculadoraDeComisiones(database); // composición: comisiones calculadas
  }

  esPeriodo(valor) {
    return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
  }

  redondear(valor) {
    return Math.round(valor * 100) / 100;
  }

  /** Suma cobrado y por cobrar agrupando por una clave (mes o complejo). */
  agrupar(comisiones, clave, nombre) {
    const grupos = new Map();
    for (const comision of comisiones) {
      const id = comision[clave];
      const grupo = grupos.get(id) || { id, nombre: nombre(comision), reservas: 0, ventasUsd: 0, cobradoUsd: 0, porCobrarUsd: 0 };
      grupo.reservas += comision.cantidadReservas;
      grupo.ventasUsd = this.redondear(grupo.ventasUsd + comision.totalReservasUsd);
      if (comision.estado === "Pagada") grupo.cobradoUsd = this.redondear(grupo.cobradoUsd + comision.montoUsd);
      else grupo.porCobrarUsd = this.redondear(grupo.porCobrarUsd + comision.montoUsd);
      grupos.set(id, grupo);
    }
    return [...grupos.values()];
  }

  /** Arma el reporte entre dos meses (incluidos). */
  generar(desde, hasta, hoy) {
    this.calculadora.generarPendientes(hoy);
    const comisiones = this.calculadora.buscar({ desde, hasta });
    const porMes = this.agrupar(comisiones, "periodo", (comision) => comision.nombrePeriodo).sort((a, b) => a.id.localeCompare(b.id));
    const porComplejo = this.agrupar(comisiones, "complejoId", (comision) => comision.complejo)
      .sort((a, b) => b.cobradoUsd + b.porCobrarUsd - (a.cobradoUsd + a.porCobrarUsd));
    const totales = porMes.reduce((suma, mes) => ({
      reservas: suma.reservas + mes.reservas,
      ventasUsd: this.redondear(suma.ventasUsd + mes.ventasUsd),
      cobradoUsd: this.redondear(suma.cobradoUsd + mes.cobradoUsd),
      porCobrarUsd: this.redondear(suma.porCobrarUsd + mes.porCobrarUsd)
    }), { reservas: 0, ventasUsd: 0, cobradoUsd: 0, porCobrarUsd: 0 });
    return { desde, hasta, generadoEn: new Date().toISOString(), porMes, porComplejo, totales };
  }

  // Acción «generarReporteDeIngresos» de la API (POST /api, ver Back/API/api.js). Solo el administrador.
  atenderGenerar(req, res) {
    const { desde, hasta } = req.body || {};
    if (!this.esPeriodo(desde) || !this.esPeriodo(hasta)) {
      return res.status(400).json({ error: "Elige el mes inicial y el mes final del reporte." });
    }
    if (desde > hasta) {
      return res.status(400).json({ error: "El mes inicial no puede ser posterior al mes final." });
    }
    res.json(this.generar(desde, hasta, this.servidor.fechaLocal()));
  }
}

module.exports = { ReporteDeIngresos };
