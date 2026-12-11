/**
 * Historia «Ver pagos pendientes» (épica Pagos, Sprint 2). Página Pagos/pagos_admin.html.
 * Actor: Administrador de CanchaYA. Ve, calculado de forma automática, lo que debe cada complejo:
 * primero las referencias que esperan revisión y luego las comisiones sin pagar.
 * Cada comisión tiene el botón «Modificar», que atiende EditorDePagoVista (Modificar pagos).
 * Acción de la API: «verPagosPendientes».
 */
class ConsultaDeCobrosPagina extends Pagina {
  constructor() {
    super();
    this.comisiones = [];
    this.elementos = {
      resumen: this.$("#collections-summary"),
      revision: this.$("#review-list"),
      pendientes: this.$("#pending-list"),
      error: this.$("#collections-error")
    };
    this.editor = new EditorDePagoVista(this); // historia «Modificar pagos»
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion("administrador"))) return;
    await this.recargar();
  }

  async recargar() {
    try {
      this.mostrar(await this.api.llamar("verPagosPendientes"));
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  tarjeta(comision) {
    return `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(comision.complejo)} · ${Formato.escaparHTML(comision.nombrePeriodo)}</strong>
        <span>$${Formato.escaparHTML(comision.montoUsd.toFixed(2))} (10 % de $${Formato.escaparHTML(comision.totalReservasUsd.toFixed(2))} en ${Formato.escaparHTML(comision.cantidadReservas)} reservas)</span>
        ${comision.referenciaNumero ? `<small>Referencia: ${Formato.escaparHTML(comision.referenciaNumero)}</small>` : ""}
        ${comision.referenciaImagen ? `<img class="reference-thumbnail" src="${Formato.escaparHTML(comision.referenciaImagen)}" alt="Captura de la referencia">` : ""}
        ${comision.notaAdmin ? `<small>Nota: ${Formato.escaparHTML(comision.notaAdmin)}</small>` : ""}</div>
        <span class="status-label">${Formato.escaparHTML(comision.estado)}</span>
        ${this.editor.boton(comision)}
      </article>`;
  }

  mostrar(datos) {
    const e = this.elementos;
    this.comisiones = [...datos.enRevision, ...datos.pendientes];
    e.resumen.innerHTML = `
      <div class="stat-box"><strong>$${datos.totalEnRevisionUsd.toFixed(2)}</strong><span>En revisión (${datos.enRevision.length})</span></div>
      <div class="stat-box"><strong>$${datos.totalPendienteUsd.toFixed(2)}</strong><span>Sin pagar (${datos.pendientes.length})</span></div>
      <div class="stat-box"><strong>${datos.complejosConDeuda}</strong><span>Complejos con pagos pendientes</span></div>`;
    e.revision.innerHTML = datos.enRevision.length ? datos.enRevision.map((comision) => this.tarjeta(comision)).join("")
      : '<p class="request-empty">No hay referencias esperando revisión.</p>';
    e.pendientes.innerHTML = datos.pendientes.length ? datos.pendientes.map((comision) => this.tarjeta(comision)).join("")
      : '<p class="request-empty">Ningún complejo tiene comisiones sin pagar.</p>';
  }
}

new ConsultaDeCobrosPagina();
