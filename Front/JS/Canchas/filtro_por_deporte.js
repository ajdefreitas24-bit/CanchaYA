/**
 * Historia «Filtrar por deporte» (épica Canchas, Sprint 2). Actor: Jugador.
 * Cuando el jugador busca canchas por zona, encima de los resultados aparecen botones con
 * los deportes. Al tocar uno, se muestran solo las canchas de ese deporte en esa zona.
 * Acción de la API: «filtrarCanchasPorDeporte».
 */
class FiltroPorDeporteVista extends Vista {
  constructor(app) {
    super(app);
    this.contenedor = this.$("#sport-filter");
    this.deportes = [];   // catálogo de deportes
    this.zona = null;     // zona de la última búsqueda
    this.elegido = null;  // deporte elegido (null = todos)
    this.contenedor.addEventListener("click", (evento) => {
      const boton = evento.target.closest("[data-filtro-deporte]");
      if (boton) this.filtrar(boton.dataset.filtroDeporte || null);
    });
    this.$("#zone-search").addEventListener("submit", () => {
      this.mostrarParaZona(this.$("#zone-search-location").value);
    });
    this.$("#change-sport").addEventListener("click", () => this.ocultar());
    app.buscador.elementos.botonPorDeporte.addEventListener("click", () => this.ocultar());
  }

  prepararCatalogo({ deportes }) {
    this.deportes = deportes || [];
  }

  /** Después de buscar por zona, muestra los botones de deportes. */
  mostrarParaZona(zona) {
    if (!zona) return;
    this.zona = zona;
    this.elegido = null;
    this.dibujar();
    this.contenedor.hidden = false;
  }

  ocultar() {
    this.contenedor.hidden = true;
    this.zona = null;
  }

  dibujar() {
    const botones = [{ id: "", nombre: "Todos", icono: "✳" }, ...this.deportes].map((deporte) => `
      <button class="secondary-button" type="button" data-filtro-deporte="${Formato.escaparHTML(deporte.id)}"
        aria-pressed="${(this.elegido || "") === deporte.id}">${Formato.escaparHTML(deporte.icono)} ${Formato.escaparHTML(deporte.nombre)}</button>`);
    this.contenedor.innerHTML = `<span class="section-kicker">FILTRAR POR DEPORTE</span>${botones.join("")}`;
  }

  /** Pide al servidor las canchas del deporte en la zona (o todas las de la zona). */
  async filtrar(deporte) {
    this.elegido = deporte;
    this.dibujar();
    if (!deporte) {
      await this.app.buscarPorZona.buscar(this.zona);
      return;
    }
    const nombre = this.deportes.find((item) => item.id === deporte)?.nombre || deporte;
    await this.app.buscador.mostrarResultados(
      `Canchas de ${nombre} en ${this.zona}`,
      async () => (await this.api.llamar("filtrarCanchasPorDeporte", { deporte, zona: this.zona })).canchas,
      `No hay canchas de ${nombre} en ${this.zona}.`
    );
  }
}
