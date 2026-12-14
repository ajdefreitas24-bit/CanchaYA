/**
 * Historia «Ver detalles del complejo» (épica Canchas, Sprint 2). Página Complejos/detalle_complejo.html.
 * Actor: Jugador. Llega desde «Escoge cuándo jugar» con ?id=<complejo>. Muestra los datos
 * del complejo, sus deportes y todas sus canchas. Acción de la API: «verDetallesDelComplejo».
 */
class FichaDeComplejoPagina extends Pagina {
  constructor() {
    super();
    this.complejoId = new URLSearchParams(window.location.search).get("id");
    this.elementos = {
      titulo: this.$("#complex-title"),
      datos: this.$("#complex-facts"),
      deportes: this.$("#complex-sports"),
      canchas: this.$("#complex-courts"),
      error: this.$("#complex-error")
    };
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.iniciar();
  }

  async iniciar() {
    try {
      const { complejo } = await this.api.llamar("verDetallesDelComplejo", { id: this.complejoId });
      this.mostrar(complejo);
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  mostrar(complejo) {
    const e = this.elementos;
    document.title = `${complejo.nombre} — CanchaYA`;
    e.titulo.textContent = complejo.nombre;
    e.datos.innerHTML = `
      <span>⌖ &nbsp;${Formato.escaparHTML(complejo.direccion)} · ${Formato.escaparHTML(complejo.zona)}</span>
      <span>☎ &nbsp;${Formato.escaparHTML(complejo.telefono)}</span>`;
    e.deportes.innerHTML = complejo.deportes.map((deporte) =>
      `<span class="status-label">${Formato.escaparHTML(deporte.icono)} ${Formato.escaparHTML(deporte.nombre)}</span>`).join(" ");
    e.canchas.innerHTML = complejo.canchas.length ? complejo.canchas.map((cancha) => `
      <article class="request-card court-detail">
        ${cancha.fotoUrl ? `<img class="court-thumbnail" src="${Formato.escaparHTML(cancha.fotoUrl)}" alt="Foto de ${Formato.escaparHTML(cancha.nombre)}">` : ""}
        <div><strong>${Formato.escaparHTML(cancha.nombre)} · ${Formato.escaparHTML(cancha.deporte)}</strong>
        <span>${Formato.escaparHTML(cancha.capacidad)}</span>
        <small>$${Formato.escaparHTML(cancha.precioPorHora)} por hora</small></div>
      </article>`).join("") : '<p class="request-empty">Este complejo todavía no tiene canchas publicadas.</p>';
  }
}

new FichaDeComplejoPagina();
