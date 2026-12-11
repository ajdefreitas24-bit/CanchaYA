/**
 * Historia «Modificar reserva» (épica Reservas, Sprint 2). Página Reservas/reservas_recibidas.html.
 * Actor: Encargado del complejo (el dueño también puede). Muestra las reservas confirmadas
 * que recibió el complejo. Con «Modificar» se elige otra fecha y otras horas libres de la misma
 * cancha (la misma cantidad de horas) y se escribe el motivo, que verá el jugador.
 * En la misma lista está «Eliminar», que atiende EliminacionDeReservaVista (Eliminar reserva).
 * Acciones de la API: «listarReservasRecibidas», «verHorariosDisponibles» y «modificarReserva».
 */
class EditorDeReservaPagina extends Pagina {
  constructor() {
    super();
    this.reservas = [];
    this.reservaEditando = null;
    this.elementos = {
      lista: this.$("#received-list"),
      seccion: this.$("#reservation-edit"),
      formulario: this.$("#reservation-form"),
      resumen: this.$("#reservation-edit-summary"),
      horas: this.$("#reservation-hours"),
      error: this.$("#reservation-form-error"),
      boton: this.$("#save-reservation")
    };
    this.eliminacion = new EliminacionDeReservaVista(this); // historia «Eliminar reserva»
    this.configurarEventos();
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion(["complejo", "encargado"]))) return;
    await this.recargarReservas();
  }

  async recargarReservas() {
    try {
      this.reservas = (await this.api.llamar("listarReservasRecibidas")).reservas;
      this.mostrarReservas();
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  mostrarReservas() {
    if (this.reservas.length === 0) {
      this.elementos.lista.innerHTML = '<p class="request-empty">No hay reservas confirmadas de hoy en adelante.</p>';
      return;
    }
    this.elementos.lista.innerHTML = this.reservas.map((reserva) => `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(reserva.cancha.nombre)} · ${Formato.escaparHTML(Formato.fechaLarga(reserva.fecha))}</strong>
        <span>${Formato.escaparHTML(reserva.horarios.join(", "))} · ${Formato.escaparHTML(reserva.jugador?.nombre || "Jugador")} (${Formato.escaparHTML(reserva.jugador?.telefono || "sin teléfono")})</span>
        ${reserva.ultimoCambio ? `<small>Último cambio: ${Formato.escaparHTML(reserva.ultimoCambio)}</small>` : ""}</div>
        <div class="inline-actions">
          <button class="secondary-button" type="button" data-reserva-modificar="${Formato.escaparHTML(reserva.id)}">Modificar</button>
          ${this.eliminacion.boton(reserva)}
        </div>
      </article>`).join("");
  }

  abrirFormulario(reserva) {
    const campos = this.elementos.formulario.elements;
    this.reservaEditando = reserva;
    this.elementos.resumen.textContent =
      `${reserva.cancha.nombre}: ${Formato.fechaLarga(reserva.fecha)}, ${reserva.horarios.join(", ")}. Elige ${reserva.horarios.length} ${reserva.horarios.length === 1 ? "hora" : "horas"}.`;
    campos.fecha.value = reserva.fecha;
    campos.fecha.min = Formato.hoy();
    campos.motivo.value = "";
    this.mostrarTexto(this.elementos.error);
    this.elementos.seccion.hidden = false;
    this.cargarHoras();
    this.elementos.seccion.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** Muestra las horas libres de la fecha elegida (más las de la propia reserva si es el mismo día). */
  async cargarHoras() {
    const reserva = this.reservaEditando;
    const fecha = this.elementos.formulario.elements.fecha.value;
    this.elementos.horas.innerHTML = '<span class="muted">Buscando horas libres…</span>';
    try {
      const { horarios } = await this.api.llamar("verHorariosDisponibles", { id: reserva.canchaId, fecha });
      const libres = new Set(horarios.filter((hora) => !hora.bloqueado).map((hora) => hora.inicio));
      if (fecha === reserva.fecha) reserva.horarios.forEach((hora) => libres.add(hora));
      const lista = [...libres].sort();
      this.elementos.horas.innerHTML = lista.length ? lista.map((hora) => `
        <label><input type="checkbox" name="hora" value="${Formato.escaparHTML(hora)}"
          ${fecha === reserva.fecha && reserva.horarios.includes(hora) ? "checked" : ""}> ${Formato.escaparHTML(hora)}</label>`).join("")
        : '<span class="muted">No hay horas libres ese día.</span>';
    } catch (error) {
      this.elementos.horas.innerHTML = "";
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  async guardar(evento) {
    evento.preventDefault();
    const campos = this.elementos.formulario.elements;
    const horarios = [...this.elementos.horas.querySelectorAll('input[name="hora"]:checked')].map((casilla) => casilla.value);
    this.mostrarTexto(this.elementos.error);
    this.elementos.boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("modificarReserva", {
        id: this.reservaEditando.id, fecha: campos.fecha.value, horarios, motivo: campos.motivo.value
      });
      this.elementos.seccion.hidden = true;
      await this.recargarReservas();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    } finally {
      this.elementos.boton.disabled = false;
    }
  }

  configurarEventos() {
    this.elementos.formulario.addEventListener("submit", (evento) => this.guardar(evento));
    this.elementos.formulario.elements.fecha.addEventListener("change", () => this.cargarHoras());
    this.$("#cancel-reservation-edit").addEventListener("click", () => { this.elementos.seccion.hidden = true; });
    this.elementos.lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-reserva-modificar]");
      const reserva = boton && this.reservas.find((item) => item.id === boton.dataset.reservaModificar);
      if (reserva) this.abrirFormulario(reserva);
    });
    this.eliminacion.conectar(this.elementos.lista);
    this.conectarCerrarSesion(this.$("#logout-button"));
  }
}

new EditorDeReservaPagina();
