/**
 * Clase entidad Comision (Sprint 2): lo que un complejo le debe a CanchaYA por un mes.
 * Es el 10 % del total de sus reservas confirmadas de ese mes. El dueño la paga fuera
 * del sistema y registra la referencia; el administrador la revisa.
 */
class Comision {
  constructor(fila) {
    this.id = fila.id;
    this.complejoId = fila.complejo_id;
    this.complejo = fila.complejo || null;            // nombre del complejo (si la consulta lo trae)
    this.periodo = fila.periodo;                      // AAAA-MM
    this.cantidadReservas = fila.cantidad_reservas;
    this.totalReservasUsd = fila.total_reservas_usd;
    this.montoUsd = fila.monto_usd;
    this.estado = fila.estado;                        // Pendiente | En revisión | Pagada
    this.referenciaNumero = fila.referencia_numero || null;
    this.referenciaImagen = fila.referencia_imagen || null;
    this.enviadaEn = fila.enviada_en || null;
    this.revisadaEn = fila.revisada_en || null;
    this.notaAdmin = fila.nota_admin || null;
  }

  /** Nombre del mes en español, por ejemplo «noviembre de 2026». */
  get nombrePeriodo() {
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
      "septiembre", "octubre", "noviembre", "diciembre"];
    const [anio, mes] = this.periodo.split("-");
    return `${meses[Number(mes) - 1]} de ${anio}`;
  }

  /** Lo que se envía por la API (incluye el nombre del mes). */
  toJSON() {
    return { ...this, nombrePeriodo: this.nombrePeriodo };
  }
}

module.exports = { Comision };
