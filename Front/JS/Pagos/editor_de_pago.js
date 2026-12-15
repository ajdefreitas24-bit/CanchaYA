/**
 * Historia «Modificar pagos» (épica Pagos, Sprint 2). Actor: Administrador de CanchaYA.
 * Vive en la página Pagos/pagos_admin.html. El administrador marca una comisión como «Pagada»
 * (referencia correcta) o la regresa a «Pendiente» con una nota, y puede ajustar el monto con nota.
 * Acción de la API: «modificarPago».
 */
class EditorDePagoVista {
  constructor(pagina) {
    this.pagina = pagina;     // la página de cobros (ConsultaDeCobrosPagina)
    this.api = pagina.api;
    this.ventana = pagina.ventana;
    this.comision = null;
    this.seccion = document.querySelector("#edit-payment");
    this.formulario = document.querySelector("#edit-payment-form");
    this.titulo = document.querySelector("#edit-payment-title");
    this.error = document.querySelector("#edit-payment-error");
    this.formulario.addEventListener("submit", (evento) => this.guardar(evento));
    document.querySelector("#cancel-edit-payment").addEventListener("click", () => { this.seccion.hidden = true; });
    for (const lista of [document.querySelector("#review-list"), document.querySelector("#pending-list")]) {
      lista.addEventListener("click", (evento) => {
        const boton = evento.target.closest("[data-pago-modificar]");
        const comision = boton && this.pagina.comisiones.find((item) => item.id === boton.dataset.pagoModificar);
        if (comision) this.abrir(comision);
      });
    }
  }

  boton(comision) {
    return `<button class="secondary-button" type="button" data-pago-modificar="${Formato.escaparHTML(comision.id)}">Modificar</button>`;
  }

  abrir(comision) {
    this.comision = comision;
    this.formulario.reset();
    this.formulario.elements.estado.value = comision.referenciaNumero ? "Pagada" : "Pendiente";
    this.formulario.elements.montoUsd.value = comision.montoUsd.toFixed(2);
    this.pagina.mostrarTexto(this.error);
    this.titulo.textContent = `${comision.complejo} · ${comision.nombrePeriodo}`;
    this.seccion.hidden = false;
    this.seccion.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async guardar(evento) {
    evento.preventDefault();
    this.pagina.mostrarTexto(this.error);
    const campos = this.formulario.elements;
    try {
      const respuesta = await this.api.llamar("modificarPago", {
        id: this.comision.id, estado: campos.estado.value, montoUsd: Number(campos.montoUsd.value), nota: campos.nota.value
      });
      this.seccion.hidden = true;
      await this.pagina.recargar();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      this.pagina.mostrarTexto(this.error, error.message);
    }
  }
}
