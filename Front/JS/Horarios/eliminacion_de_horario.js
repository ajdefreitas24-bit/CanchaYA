/**
 * Historia «Eliminar horario» (épica Horarios, Sprint 2). Actor: Encargado del complejo.
 * Vive en la página Horarios/modificar_horario.html: cada horario de la lista tiene el botón
 * «Eliminar». Pide confirmación y llama a la API (POST /api, acción «eliminarHorario»).
 */
class EliminacionDeHorarioVista {
  constructor(pagina) {
    this.pagina = pagina;                          // la página de horarios (EditorDeHorarioPagina)
    this.api = pagina.api;
    this.ventana = pagina.ventana;
    this.confirmacion = new VentanaConfirmacion(); // pregunta «¿Seguro?»
  }

  boton(horario) {
    return `<button class="secondary-button" type="button" data-horario-eliminar="${Formato.escaparHTML(horario.id)}">Eliminar</button>`;
  }

  conectar(lista) {
    lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-horario-eliminar]");
      const horario = boton && this.pagina.horarios.find((item) => item.id === boton.dataset.horarioEliminar);
      if (horario) this.eliminar(horario, boton);
    });
  }

  async eliminar(horario, boton) {
    const seguro = await this.confirmacion.confirmar(
      `¿Eliminar el horario de ${horario.horaInicio} a ${horario.horaFin} del ${Formato.fechaLarga(horario.fecha)} (${horario.cancha})? Los jugadores ya no podrán reservar esas horas.`
    );
    if (!seguro) return;
    boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("eliminarHorario", { id: horario.id });
      await this.pagina.recargarHorarios();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      boton.disabled = false;
      await this.ventana.mostrar(error.message, { tipo: "aviso" });
    }
  }
}
