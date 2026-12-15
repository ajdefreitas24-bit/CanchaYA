/**
 * Historia «Eliminar solicitudes» (épica Complejos, Sprint 2). Actor: Administrador de CanchaYA.
 * Vive en la página Solicitudes/solicitudes.html, en el detalle de una solicitud. Si la solicitud
 * está pendiente o rechazada, aparece el botón «Eliminar solicitud». Acción de la API: «eliminarSolicitudDeComplejo».
 */
class EliminacionDeSolicitudVista {
  constructor(pagina) {
    this.pagina = pagina;                          // la página de solicitudes (VerSolicitudesPagina)
    this.api = pagina.api;
    this.ventana = pagina.ventana;
    this.confirmacion = new VentanaConfirmacion();
    this.solicitud = null;
    this.boton = pagina.$("#delete-request");
    this.boton.addEventListener("click", () => this.eliminar());
  }

  /** Se llama al abrir el detalle: el botón solo aparece si la solicitud no está aprobada. */
  preparar(solicitud, id) {
    this.solicitud = { ...solicitud, id: solicitud.id || id };
    this.boton.hidden = solicitud.estado === "Aprobado";
    this.boton.disabled = false;
  }

  async eliminar() {
    const seguro = await this.confirmacion.confirmar(
      `¿Eliminar la solicitud de «${this.solicitud.nombreComplejo}»? Se borrará también su cuenta y el correo y el RIF quedarán libres.`
    );
    if (!seguro) return;
    this.boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("eliminarSolicitudDeComplejo", { id: this.solicitud.id });
      await this.ventana.mostrar(respuesta.mensaje);
      await this.pagina.mostrarLista();
    } catch (error) {
      this.boton.disabled = false;
      await this.ventana.mostrar(error.message, { tipo: "aviso" });
    }
  }
}
