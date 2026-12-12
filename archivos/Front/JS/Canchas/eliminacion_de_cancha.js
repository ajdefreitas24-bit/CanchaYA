/**
 * Historia «Eliminar cancha» (épica Canchas, Sprint 2). Actor: Dueño del complejo.
 * Vive dentro de la página Canchas/agregar_cancha.html («Mis canchas»): cada cancha
 * de la lista tiene el botón «Eliminar». Pide confirmación, llama a la API
 * (POST /api, acción «eliminarCancha») y avisa a la página para que actualice la lista.
 */
class EliminacionDeCanchaVista {
  constructor(pagina) {
    this.pagina = pagina;                          // la página «Mis canchas» (AgregarCanchaPagina)
    this.api = pagina.api;                         // el mismo cliente de la API de la página
    this.ventana = pagina.ventana;                 // para el mensaje final con «OK»
    this.confirmacion = new VentanaConfirmacion(); // para preguntar «¿Seguro?»
  }

  /** HTML del botón que se agrega a cada cancha de la lista. */
  boton(cancha) {
    return `<button class="secondary-button delete-court-button" type="button" data-cancha-eliminar="${Formato.escaparHTML(cancha.id)}">Eliminar</button>`;
  }

  /** Escucha los clics en los botones «Eliminar» de la lista. */
  conectar(lista) {
    lista.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-cancha-eliminar]");
      const cancha = boton && this.pagina.canchas.find((item) => item.id === boton.dataset.canchaEliminar);
      if (cancha) this.eliminar(cancha, boton);
    });
  }

  /** Pide confirmación y elimina la cancha; si tiene reservas activas, muestra el aviso del servidor. */
  async eliminar(cancha, boton) {
    const seguro = await this.confirmacion.confirmar(
      `¿Seguro que quieres eliminar la cancha «${cancha.nombre}»? Se borrarán también sus horarios.`
    );
    if (!seguro) return;
    boton.disabled = true;
    try {
      const respuesta = await this.api.llamar("eliminarCancha", { id: cancha.id });
      await this.pagina.recargarCanchas();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      boton.disabled = false;
      await this.ventana.mostrar(error.message, { tipo: "aviso" });
    }
  }
}
