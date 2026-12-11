/**
 * Historia «Consultar estado de solicitud» (épica Complejos, Sprint 2). Página Complejos/estado_solicitud.html.
 * Actor: Dueño del complejo. Mientras su complejo no está aprobado no puede iniciar sesión;
 * aquí escribe su correo y contraseña y ve el estado, las fechas y, si fue rechazada, el motivo.
 * Acción de la API: «consultarEstadoDeSolicitud» (no necesita sesión).
 */
class ConsultaDeSolicitudPagina extends Pagina {
  constructor() {
    super();
    this.formulario = this.$("#status-form");
    this.error = this.$("#status-error");
    this.resultado = this.$("#status-result");
    this.formulario.addEventListener("submit", (evento) => this.consultar(evento));
    this.$("#logout-button").hidden = true; // esta página se usa sin iniciar sesión
  }

  async consultar(evento) {
    evento.preventDefault();
    this.mostrarTexto(this.error);
    this.resultado.hidden = true;
    try {
      const { solicitud } = await this.api.llamar("consultarEstadoDeSolicitud", {
        correo: this.formulario.elements.correo.value,
        password: this.formulario.elements.password.value
      });
      this.mostrar(solicitud);
    } catch (error) {
      this.mostrarTexto(this.error, error.message);
    }
  }

  mostrar(solicitud) {
    const fecha = (valor) => (valor ? Formato.fechaLarga(valor.slice(0, 10)) : "Todavía no");
    this.resultado.innerHTML = `
      <div class="section-title"><h2>${Formato.escaparHTML(solicitud.nombreComplejo)}</h2><span class="status-label">${Formato.escaparHTML(solicitud.estado)}</span></div>
      <div class="complex-facts">
        <span>RIF: ${Formato.escaparHTML(solicitud.rif)} · Zona: ${Formato.escaparHTML(solicitud.zona)}</span>
        <span>Enviada: ${Formato.escaparHTML(fecha(solicitud.solicitadoEn))}</span>
        <span>Revisada: ${Formato.escaparHTML(fecha(solicitud.revisadoEn))}</span>
        ${solicitud.motivoRechazo ? `<span><strong>Motivo del rechazo:</strong> ${Formato.escaparHTML(solicitud.motivoRechazo)}</span>` : ""}
        <span><strong>Siguiente paso:</strong> ${Formato.escaparHTML(solicitud.siguientePaso)}</span>
      </div>`;
    this.resultado.hidden = false;
  }
}

new ConsultaDeSolicitudPagina();
