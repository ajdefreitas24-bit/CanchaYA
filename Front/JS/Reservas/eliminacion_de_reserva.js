/**
 * Historia «Eliminar reserva» (épica Reservas, Sprint 2). Actor: Encargado del complejo.
 * Vive en la página Reservas/reservas_recibidas.html: cada reserva tiene el botón «Eliminar».
 * Pide el motivo (lo verá el jugador), confirma y llama a la API (acción «eliminarReserva»).
 */
class EliminacionDeReservaVista {
  constructor(pagina) {
    this.pagina = pagina;                          // la página de reservas recibidas (EditorDeReservaPagina)
    this.api = pagina.api;
    this.ventana = pagina.ventana;
    this.confirmacion = new VentanaConfirmacion();
  }

  boton(reserva) {
    return `<button class="secondary-button" type="button" data-reserva-eliminar="${Formato.escaparHTML(reserva.id)}">Eliminar</button>`;
  }

  conectar(lista) {
    lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-reserva-eliminar]");
      const reserva = boton && this.pagina.reservas.find((item) => item.id === boton.dataset.reservaEliminar);
      if (reserva) this.eliminar(reserva, boton);
    });
  }

  async eliminar(reserva, boton) {
    const motivo = window.prompt("Escribe el motivo de la eliminación (el jugador lo verá):", "");
    if (motivo === null) return;
    const seguro = await this.confirmacion.confirmar(
      `¿Eliminar la reserva de ${reserva.cancha.nombre} del ${Formato.fechaLarga(reserva.fecha)} (${reserva.horarios.join(", ")})? Las horas quedarán libres.`
    );
    if (!seguro) return;
    boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("eliminarReserva", { id: reserva.id, motivo });
      await this.pagina.recargarReservas();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      boton.disabled = false;
      await this.ventana.mostrar(error.message, { tipo: "aviso" });
    }
  }
}
