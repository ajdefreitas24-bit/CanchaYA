/**
 * Historia «Consultar pagos pendientes» (épica Pagos, Sprint 2). Página Pagos/comisiones.html.
 * Actor: Dueño del complejo. Muestra lo que debe a CanchaYA (10 % de las reservas confirmadas
 * de cada mes terminado), lo que está en revisión, lo que lleva el mes en curso y lo ya pagado.
 * Cada comisión pendiente tiene el botón «Pagar», que atiende PagoDeComisionVista (Pagar comisión).
 * Acción de la API: «consultarPagosPendientes».
 */
class ConsultaDePagosPagina extends Pagina {
  constructor() {
    super();
    this.pendientes = [];
    this.elementos = {
      resumen: this.$("#payments-summary"),
      pendientes: this.$("#pending-list"),
      revision: this.$("#review-list"),
      pagadas: this.$("#paid-list"),
      error: this.$("#payments-error")
    };
    this.pago = new PagoDeComisionVista(this); // historia «Pagar comisión»
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion("complejo"))) return;
    await this.recargar();
  }

  async recargar() {
    try {
      this.mostrar(await this.api.llamar("consultarPagosPendientes"));
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  tarjeta(comision, extra = "") {
    return `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(comision.nombrePeriodo)} · $${Formato.escaparHTML(comision.montoUsd.toFixed(2))}</strong>
        <span>${Formato.escaparHTML(comision.cantidadReservas)} ${comision.cantidadReservas === 1 ? "reserva" : "reservas"} por $${Formato.escaparHTML(comision.totalReservasUsd.toFixed(2))}</span>
        ${comision.notaAdmin ? `<small>Nota de CanchaYA: ${Formato.escaparHTML(comision.notaAdmin)}</small>` : ""}</div>
        <span class="status-label">${Formato.escaparHTML(comision.estado)}</span>${extra}
      </article>`;
  }

  mostrar(datos) {
    const e = this.elementos;
    this.pendientes = datos.pendientes;
    e.resumen.innerHTML = `
      <div class="stat-box"><strong>$${datos.totalPendienteUsd.toFixed(2)}</strong><span>Total pendiente</span></div>
      <div class="stat-box"><strong>$${datos.mesEnCurso.montoUsd.toFixed(2)}</strong><span>Mes en curso (${datos.mesEnCurso.cantidadReservas} ${datos.mesEnCurso.cantidadReservas === 1 ? "reserva" : "reservas"}, se cobra al terminar el mes)</span></div>
      <div class="stat-box"><strong>${datos.porcentaje} %</strong><span>Comisión de CanchaYA</span></div>`;
    e.pendientes.innerHTML = datos.pendientes.length
      ? datos.pendientes.map((comision) => this.tarjeta(comision, this.pago.boton(comision))).join("")
      : '<p class="request-empty">No tienes comisiones pendientes.</p>';
    e.revision.innerHTML = datos.enRevision.length
      ? datos.enRevision.map((comision) => this.tarjeta(comision)).join("")
      : '<p class="request-empty">No hay pagos en revisión.</p>';
    e.pagadas.innerHTML = datos.pagadas.length
      ? datos.pagadas.map((comision) => this.tarjeta(comision)).join("")
      : '<p class="request-empty">Todavía no hay pagos registrados.</p>';
  }
}

new ConsultaDePagosPagina();
