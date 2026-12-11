/**
 * Historia «Cancelar reserva» (épica Reservas).
 * En «Ver reservaciones» el jugador ve sus reservas confirmadas y puede
 * cancelar una. El horario vuelve a quedar disponible y el complejo recibe
 * un aviso. Habla con la API (POST /api) con las acciones
 * «listarReservasDelJugador» y «cancelarReserva».
 */
class CancelarReservaVista extends Vista {
  constructor(app) {
    super(app);
    this.boton = this.$("#show-reservations");
    this.contador = this.$("#reservation-count");
    this.seccion = this.$("#player-reservations");
    this.lista = this.$("#player-reservations-list");
    this.configurarEventos();
  }

  alIniciarSesion(usuario) {
    this.seccion.hidden = true;
    this.actualizar(usuario).catch((error) => this.app.mostrarMensajeSesion(error.message));
  }

  async actualizar(usuario) {
    if (usuario?.tipo !== "jugador") return;
    const { reservaciones, eliminadas = [] } = await this.api.llamar("listarReservasDelJugador");
    this.app.actualizarContador(this.contador, reservaciones.length);
    if (!this.seccion.hidden) this.renderizar(reservaciones, eliminadas);
  }

  renderizar(reservaciones, eliminadas = []) {
    // Sprint 2: avisos de reservas que el complejo eliminó, con su motivo.
    const avisos = eliminadas.map((reserva) => `
      <article class="request-card cancellation-card">
        <div><strong>${Formato.escaparHTML(reserva.cancha.nombre)} · ${Formato.escaparHTML(Formato.fechaLarga(reserva.fecha))}</strong>
        <span>El complejo eliminó esta reserva. Motivo: ${Formato.escaparHTML(reserva.motivo)}</span></div>
        <span class="status-label">Eliminada</span>
      </article>`).join("");
    if (reservaciones.length === 0) {
      this.lista.innerHTML = avisos + '<p class="request-empty">Todavía no tienes reservaciones confirmadas.</p>';
      return;
    }
    this.lista.innerHTML = reservaciones.map((reserva) => `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(reserva.cancha.nombre)}</strong>
        <span>${Formato.escaparHTML(Formato.fechaLarga(reserva.fecha))} · ${Formato.escaparHTML(reserva.horarios.join(", "))}</span>
        <small>${reserva.motivoCambio ? `El complejo cambió esta reserva. Motivo: ${Formato.escaparHTML(reserva.motivoCambio)}` : "Reserva confirmada"}</small></div><span class="status-label">${reserva.motivoCambio ? "Modificada" : "Confirmada"}</span>
        <button class="secondary-button cancel-reservation-button" type="button" data-cancelar-reserva="${Formato.escaparHTML(reserva.id)}">Cancelar reservación</button>
      </article>
    `).join("") + avisos;
  }

  /** Pide confirmación y cancela la reserva en el servidor. */
  async cancelar(reservaId, boton) {
    const confirmar = window.confirm(
      "¿Estás seguro de que deseas cancelar esta reservación? En esta versión no se realizan reembolsos. Si cancelas, el horario volverá a estar disponible."
    );
    if (!confirmar) return;
    boton.disabled = true;
    try {
      const resultado = await this.api.llamar("cancelarReserva", { id: reservaId });
      this.app.mostrarMensajeSesion(resultado.mensaje);
      await this.app.actualizarVistas();
    } catch (error) {
      this.app.mostrarMensajeSesion(error.message);
      boton.disabled = false;
    }
  }

  configurarEventos() {
    this.boton.addEventListener("click", async () => {
      this.app.verificarPago.ocultarNotificacionesJugador();
      this.seccion.hidden = false;
      try {
        await this.actualizar(this.app.usuario);
      } catch (error) {
        this.app.mostrarMensajeSesion(error.message);
      }
    });
    this.lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-cancelar-reserva]");
      if (boton) this.cancelar(boton.dataset.cancelarReserva, boton);
    });
  }
}
