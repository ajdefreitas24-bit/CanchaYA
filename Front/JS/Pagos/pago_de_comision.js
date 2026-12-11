/**
 * Historia «Pagar comisión» (épica Pagos, Sprint 2). Actor: Dueño del complejo.
 * Vive en la página Pagos/comisiones.html. El dueño paga fuera de CanchaYA (transferencia o
 * pago móvil) y aquí registra el número de referencia y la captura. Acción de la API: «pagarComision».
 */
class PagoDeComisionVista {
  constructor(pagina) {
    this.pagina = pagina;           // la página de pagos (ConsultaDePagosPagina)
    this.api = pagina.api;
    this.ventana = pagina.ventana;
    this.comision = null;           // comisión que se está pagando
    this.seccion = document.querySelector("#pay-section");
    this.formulario = document.querySelector("#pay-form");
    this.titulo = document.querySelector("#pay-title");
    this.error = document.querySelector("#pay-error");
    this.formulario.addEventListener("submit", (evento) => this.pagar(evento));
    document.querySelector("#cancel-pay").addEventListener("click", () => { this.seccion.hidden = true; });
    document.querySelector("#pending-list").addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-comision-pagar]");
      const comision = boton && this.pagina.pendientes.find((item) => item.id === boton.dataset.comisionPagar);
      if (comision) this.abrir(comision);
    });
  }

  boton(comision) {
    return `<button class="primary-button" type="button" data-comision-pagar="${Formato.escaparHTML(comision.id)}">Pagar</button>`;
  }

  abrir(comision) {
    this.comision = comision;
    this.formulario.reset();
    this.pagina.limpiarErroresDeCampos(this.formulario);
    this.pagina.mostrarTexto(this.error);
    this.titulo.textContent = `Pagar ${comision.nombrePeriodo}: $${comision.montoUsd.toFixed(2)}`;
    this.seccion.hidden = false;
    this.seccion.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async pagar(evento) {
    evento.preventDefault();
    this.pagina.limpiarErroresDeCampos(this.formulario);
    this.pagina.mostrarTexto(this.error);
    const archivo = this.formulario.elements.referencia.files[0];
    try {
      const respuesta = await this.api.llamar("pagarComision", {
        id: this.comision.id,
        referenciaNumero: this.formulario.elements.referenciaNumero.value,
        referencia: archivo ? await ApiCliente.leerArchivo(archivo) : ""
      });
      this.seccion.hidden = true;
      await this.pagina.recargar();
      await this.ventana.mostrar(respuesta.mensaje);
    } catch (error) {
      this.pagina.mostrarErroresDeCampos(this.formulario, error.datos?.errores);
      this.pagina.mostrarTexto(this.error, error.message);
    }
  }
}
