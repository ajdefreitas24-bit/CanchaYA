/**
 * Historia «Modificar horario» (épica Horarios, Sprint 2). Página Horarios/modificar_horario.html.
 * Actor: Encargado del complejo (el dueño también puede). Muestra los próximos horarios del
 * complejo; al presionar «Modificar» abre el formulario con los datos actuales y envía los cambios.
 * En la misma lista está el botón «Eliminar», que atiende EliminacionDeHorarioVista (Eliminar horario).
 * Acciones de la API: «listarHorariosDelComplejo» y «modificarHorario».
 */
class EditorDeHorarioPagina extends Pagina {
  constructor() {
    super();
    this.horarios = [];        // próximos horarios del complejo
    this.canchas = [];         // canchas del complejo, para el selector
    this.horarioEditando = null;
    this.elementos = {
      lista: this.$("#schedules-list"),
      seccionFormulario: this.$("#schedule-edit"),
      formulario: this.$("#schedule-form"),
      error: this.$("#schedule-form-error"),
      boton: this.$("#save-schedule")
    };
    this.eliminacion = new EliminacionDeHorarioVista(this); // historia «Eliminar horario»
    this.configurarEventos();
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion(["complejo", "encargado"]))) return;
    await this.recargarHorarios();
  }

  /** Pide los horarios de hoy en adelante y los muestra. */
  async recargarHorarios() {
    try {
      const { canchas, horarios } = await this.api.llamar("listarHorariosDelComplejo");
      this.canchas = canchas;
      this.horarios = horarios;
      this.mostrarHorarios();
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  mostrarHorarios() {
    if (this.horarios.length === 0) {
      this.elementos.lista.innerHTML = '<p class="request-empty">No hay horarios de hoy en adelante.</p>';
      return;
    }
    this.elementos.lista.innerHTML = this.horarios.map((horario) => `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(horario.cancha)}</strong>
        <span>${Formato.escaparHTML(Formato.fechaLarga(horario.fecha))} · ${Formato.escaparHTML(horario.horaInicio)} a ${Formato.escaparHTML(horario.horaFin)}</span></div>
        <div class="inline-actions">
          <button class="secondary-button" type="button" data-horario-modificar="${Formato.escaparHTML(horario.id)}">Modificar</button>
          ${this.eliminacion.boton(horario)}
        </div>
      </article>`).join("");
  }

  /** Abre el formulario con los datos actuales del horario. */
  abrirFormulario(horario) {
    const campos = this.elementos.formulario.elements;
    this.horarioEditando = horario;
    campos.canchaId.innerHTML = this.canchas.map((cancha) =>
      `<option value="${Formato.escaparHTML(cancha.id)}">${Formato.escaparHTML(cancha.nombre)}</option>`).join("");
    campos.canchaId.value = horario.canchaId;
    campos.fecha.value = horario.fecha;
    campos.fecha.min = Formato.hoy();
    campos.horaInicio.value = horario.horaInicio;
    campos.horaFin.value = horario.horaFin;
    this.limpiarErroresDeCampos(this.elementos.formulario);
    this.mostrarTexto(this.elementos.error);
    this.elementos.seccionFormulario.hidden = false;
    this.elementos.seccionFormulario.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  cerrarFormulario() {
    this.horarioEditando = null;
    this.elementos.seccionFormulario.hidden = true;
  }

  /** Envía los cambios; el servidor revisa reglas, choques y reservas activas. */
  async guardar(evento) {
    evento.preventDefault();
    const formulario = this.elementos.formulario;
    this.limpiarErroresDeCampos(formulario);
    this.mostrarTexto(this.elementos.error);
    this.elementos.boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("modificarHorario", {
        id: this.horarioEditando.id,
        canchaId: formulario.elements.canchaId.value,
        fecha: formulario.elements.fecha.value,
        horaInicio: formulario.elements.horaInicio.value,
        horaFin: formulario.elements.horaFin.value
      });
      this.cerrarFormulario();
      await this.recargarHorarios();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      this.mostrarErroresDeCampos(formulario, error.datos?.errores);
      this.mostrarTexto(this.elementos.error, error.message);
    } finally {
      this.elementos.boton.disabled = false;
    }
  }

  configurarEventos() {
    this.elementos.formulario.addEventListener("submit", (evento) => this.guardar(evento));
    this.$("#cancel-schedule-edit").addEventListener("click", () => this.cerrarFormulario());
    this.elementos.lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-horario-modificar]");
      const horario = boton && this.horarios.find((item) => item.id === boton.dataset.horarioModificar);
      if (horario) this.abrirFormulario(horario);
    });
    this.eliminacion.conectar(this.elementos.lista);
    this.conectarCerrarSesion(this.$("#logout-button"));
  }
}

new EditorDeHorarioPagina();
