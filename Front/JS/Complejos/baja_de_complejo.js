/**
 * Historia «Eliminar registro» (épica Complejos, Sprint 2). Página Complejos/eliminar_registro.html.
 * Actor: Dueño del complejo. Para dar de baja su complejo escribe su contraseña (y un motivo opcional).
 * Si tiene reservas activas o comisiones sin pagar, el servidor no lo permite y explica por qué.
 * Acción de la API: «eliminarRegistroDeComplejo».
 */
class BajaDeComplejoPagina extends Pagina {
  constructor() {
    super();
    this.formulario = this.$("#delete-complex-form");
    this.error = this.$("#delete-complex-error");
    this.boton = this.$("#delete-complex");
    this.confirmacion = new VentanaConfirmacion();
    this.formulario.addEventListener("submit", (evento) => this.eliminar(evento));
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.exigirSesion("complejo");
  }

  async eliminar(evento) {
    evento.preventDefault();
    this.mostrarTexto(this.error);
    const seguro = await this.confirmacion.confirmar(
      "¿Seguro que quieres eliminar tu complejo de CanchaYA? Se borrarán tus canchas y horarios, y ya no podrás iniciar sesión.",
      { boton: "Sí, eliminar mi registro" }
    );
    if (!seguro) return;
    this.boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("eliminarRegistroDeComplejo", {
        password: this.formulario.elements.password.value,
        motivo: this.formulario.elements.motivo.value
      });
      await this.ventana.mostrar(respuesta.mensaje);
      try { await this.api.cerrarSesion(); } catch { this.api.borrarToken(); } // la sesión ya se cerró en el servidor
      this.volverAlInicio();
    } catch (error) {
      this.mostrarTexto(this.error, error.message);
      this.boton.disabled = false;
    }
  }
}

new BajaDeComplejoPagina();
