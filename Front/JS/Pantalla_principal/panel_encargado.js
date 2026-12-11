/**
 * Panel del Encargado del complejo (base común del Sprint 2), en la página principal.
 * Saluda al encargado y muestra cuántas reservas confirmadas tiene su complejo.
 * Los botones llevan a Agregar horario, Modificar/Eliminar horario y Reservas recibidas.
 */
class PanelEncargadoVista extends Vista {
  constructor(app) {
    super(app);
    this.nombre = this.$("#manager-name");
    this.contador = this.$("#manager-reservation-count");
    this.resumen = this.$("#manager-summary");
  }

  alIniciarSesion(usuario) {
    if (usuario?.tipo !== "encargado") return;
    this.nombre.textContent = `${usuario.nombre}.`;
    this.actualizar(usuario).catch((error) => { this.resumen.textContent = error.message; });
  }

  async actualizar(usuario) {
    if (usuario?.tipo !== "encargado") return;
    const { reservas } = await this.api.llamar("listarReservasRecibidas");
    this.app.actualizarContador(this.contador, reservas.length);
  }
}
