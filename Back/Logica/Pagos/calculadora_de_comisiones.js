const crypto = require("node:crypto");
const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { Comision } = require("../../Datos/Pagos/comision");

/**
 * Base común del Sprint 2 (épica Pagos): calcula de forma automática cuánto debe pagar
 * cada complejo. Regla de negocio: CanchaYA cobra el 10 % de las reservas confirmadas
 * (no canceladas ni eliminadas) de cada mes; el complejo paga cuando el mes termina.
 * La usan Consultar pagos pendientes, Pagar comisión, Ver pagos pendientes,
 * Modificar pagos y Generar reporte de ingresos.
 */
class CalculadoraDeComisiones extends LogicaBase {
  constructor(database) {
    super(database);
    this.porcentaje = 0.10; // 10 % de comisión
  }

  /** Mes AAAA-MM de una fecha AAAA-MM-DD. */
  periodoDe(fecha) {
    return fecha.slice(0, 7);
  }

  /** Reservas que cuentan para la comisión, agrupadas por complejo y mes (opcionalmente de un complejo). */
  totalesPorMes(complejoId = null) {
    const filas = this.db.prepare(`
      SELECT r.complejo_id, r.fecha, r.cancha_json, r.horarios_json
      FROM reservas r
      JOIN decisiones_reserva d ON d.reserva_id = r.id AND d.estado = 'confirmada'
      WHERE (? IS NULL OR r.complejo_id = ?)
        AND NOT EXISTS (SELECT 1 FROM cancelaciones_reserva c WHERE c.reserva_id = r.id)
        AND NOT EXISTS (SELECT 1 FROM reservas_eliminadas e WHERE e.reserva_id = r.id)
    `).all(complejoId, complejoId);
    const totales = new Map();
    for (const fila of filas) {
      const clave = `${fila.complejo_id}|${this.periodoDe(fila.fecha)}`;
      const precio = JSON.parse(fila.cancha_json).precioPorHora * JSON.parse(fila.horarios_json).length;
      const actual = totales.get(clave) || { complejoId: fila.complejo_id, periodo: this.periodoDe(fila.fecha), cantidad: 0, total: 0 };
      actual.cantidad += 1;
      actual.total = Math.round((actual.total + precio) * 100) / 100;
      totales.set(clave, actual);
    }
    return [...totales.values()];
  }

  /** Comisión redondeada a centavos. */
  montoDe(total) {
    return Math.round(total * this.porcentaje * 100) / 100;
  }

  /**
   * Crea las comisiones de los meses YA TERMINADOS que todavía no existen.
   * Se llama cada vez que alguien consulta los pagos, así el cálculo es automático.
   */
  generarPendientes(hoy) {
    const mesActual = this.periodoDe(hoy);
    const insertar = this.db.prepare(`
      INSERT OR IGNORE INTO comisiones (id, complejo_id, periodo, cantidad_reservas, total_reservas_usd, monto_usd)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const mes of this.totalesPorMes()) {
      if (mes.periodo < mesActual && mes.total > 0) {
        insertar.run(crypto.randomUUID(), mes.complejoId, mes.periodo, mes.cantidad, mes.total, this.montoDe(mes.total));
      }
    }
  }

  /** Lo que va acumulando el complejo en el mes que todavía no termina. */
  mesEnCurso(complejoId, hoy) {
    const periodo = this.periodoDe(hoy);
    const mes = this.totalesPorMes(complejoId).find((item) => item.periodo === periodo) || { cantidad: 0, total: 0 };
    return { periodo, cantidadReservas: mes.cantidad, totalReservasUsd: mes.total, montoUsd: this.montoDe(mes.total) };
  }

  /** Busca comisiones con filtros sencillos; devuelve objetos Comision. */
  buscar({ complejoId = null, estados = null, desde = null, hasta = null } = {}) {
    const filas = this.db.prepare(`
      SELECT k.*, u.nombre AS complejo
      FROM comisiones k JOIN usuarios u ON u.id = k.complejo_id
      WHERE (? IS NULL OR k.complejo_id = ?)
        AND (? IS NULL OR k.periodo >= ?)
        AND (? IS NULL OR k.periodo <= ?)
      ORDER BY k.periodo DESC, u.nombre
    `).all(complejoId, complejoId, desde, desde, hasta, hasta);
    return filas.map((fila) => new Comision(fila)).filter((comision) => !estados || estados.includes(comision.estado));
  }

  /** Una comisión por id (null si no existe). */
  buscarPorId(id) {
    if (typeof id !== "string") return null;
    const fila = this.db.prepare(`
      SELECT k.*, u.nombre AS complejo FROM comisiones k JOIN usuarios u ON u.id = k.complejo_id WHERE k.id = ?
    `).get(id);
    return fila ? new Comision(fila) : null;
  }
}

module.exports = { CalculadoraDeComisiones };
