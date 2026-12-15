/**
 * Historia «Agregar cancha» (épica Canchas). Página Canchas/agregar_cancha.html.
 * El encargado del complejo (ya aprobado) publica una cancha: deporte (solo los
 * que ofrece su complejo), nombre, ubicación, capacidad, precio por hora y foto.
 * Cada cancha de la lista tiene el botón «Modificar», que lleva a la historia
 * «Modificar cancha» (página Canchas/modificar_cancha.html), y el botón «Eliminar»,
 * que atiende la clase EliminacionDeCanchaVista (historia «Eliminar cancha»).
 * Habla con la API (POST /api) con las acciones «listarCanchasDelComplejo» y «agregarCancha».
 */
class AgregarCanchaPagina extends Pagina {
  constructor() {
    super();
    this.canchas = [];
    this.elementos = {
      formulario: this.$("#court-form"),
      titulo: this.$("#court-form-title"),
      deporte: this.$("#court-sport"),
      nombre: this.$("#court-name"),
      ubicacion: this.$("#court-location"),
      capacidad: this.$("#court-capacity"),
      precio: this.$("#court-price"),
      foto: this.$("#court-photo"),
      vistaPrevia: this.$("#court-photo-preview"),
      error: this.$("#court-form-error"),
      botonGuardar: this.$("#save-court"),
      lista: this.$("#complex-courts-list")
    };
    this.eliminacion = new EliminacionDeCanchaVista(this); // historia «Eliminar cancha» (Sprint 2)
    this.configurarEventos();
    this.iniciar();
  }

  /** Vuelve a pedir la lista de canchas del complejo y la muestra. */
  async recargarCanchas() {
    this.mostrarCanchas((await this.api.llamar("listarCanchasDelComplejo")).canchas);
  }

  async iniciar() {
    if (!(await this.exigirSesion("complejo"))) return;
    try {
      const [{ deportes }, { ubicaciones }, misCanchas] = await Promise.all([
        this.api.llamar("listarDeportes"),
        this.api.llamar("listarUbicaciones"),
        this.api.llamar("listarCanchasDelComplejo")
      ]);
      this.zonaDelComplejo = misCanchas.zona;
      this.llenarOpciones(deportes.filter((deporte) => misCanchas.deportes.includes(deporte.id)), ubicaciones);
      this.reiniciarFormulario();
      this.mostrarCanchas(misCanchas.canchas);
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  /** Solo aparecen los deportes que el complejo registró al hacer su solicitud. */
  llenarOpciones(deportes, ubicaciones) {
    this.elementos.deporte.innerHTML = [
      '<option value="">Selecciona un deporte</option>',
      ...deportes.map((deporte) => `<option value="${Formato.escaparHTML(deporte.id)}">${Formato.escaparHTML(deporte.nombre)}</option>`)
    ].join("");
    this.elementos.ubicacion.innerHTML = [
      '<option value="">Selecciona una ubicación</option>',
      ...ubicaciones.map((zona) => `<option value="${Formato.escaparHTML(zona)}">${Formato.escaparHTML(zona)}</option>`)
    ].join("");
  }

  mostrarCanchas(canchas) {
    this.canchas = canchas;
    if (canchas.length === 0) {
      this.elementos.lista.innerHTML = '<p class="request-empty">Todavía no has registrado canchas.</p>';
      return;
    }
    this.elementos.lista.innerHTML = canchas.map((cancha) => `
      <article class="request-card court-detail">
        ${cancha.fotoUrl ? `<img class="court-thumbnail" src="${Formato.escaparHTML(cancha.fotoUrl)}" alt="Foto de ${Formato.escaparHTML(cancha.nombre)}">` : ""}
        <div><strong>${Formato.escaparHTML(cancha.nombre)} · ${Formato.escaparHTML(cancha.deporte)}</strong>
        <span>${Formato.escaparHTML(cancha.ubicacion)} · ${Formato.escaparHTML(cancha.capacidad)}</span>
        <small>$${Formato.escaparHTML(cancha.precioPorHora)} por hora</small></div>
        <a class="secondary-button edit-court-button" href="/HTML/Canchas/modificar_cancha.html?id=${encodeURIComponent(cancha.id)}">Modificar</a>
        ${this.eliminacion.boton(cancha)}
      </article>
    `).join("");
  }

  /** Deja el formulario vacío para publicar una cancha nueva. */
  reiniciarFormulario() {
    const e = this.elementos;
    e.formulario.reset();
    if (this.zonaDelComplejo) e.ubicacion.value = this.zonaDelComplejo;
    e.vistaPrevia.hidden = true;
    e.vistaPrevia.removeAttribute("src");
    this.mostrarTexto(e.error);
  }

  /** Revisa en el navegador el tipo y el tamaño de la foto antes de enviarla. */
  revisarFoto() {
    const archivo = this.elementos.foto.files[0];
    if (!archivo) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(archivo.type) || archivo.size > 5 * 1024 * 1024) {
      this.elementos.foto.value = "";
      this.mostrarTexto(this.elementos.error, "Selecciona una imagen PNG, JPG o WEBP de máximo 5 MB.");
      return;
    }
    this.elementos.vistaPrevia.src = URL.createObjectURL(archivo);
    this.elementos.vistaPrevia.hidden = false;
    this.mostrarTexto(this.elementos.error);
  }

  /** Envía la cancha al servidor, que valida los datos y la guarda. */
  async guardar(evento) {
    evento.preventDefault();
    const e = this.elementos;
    this.mostrarTexto(e.error);
    e.botonGuardar.disabled = true;
    const datos = {
      deporteId: e.deporte.value,
      nombre: e.nombre.value,
      ubicacion: e.ubicacion.value,
      capacidad: Number(e.capacidad.value),
      precioPorHora: Number(e.precio.value)
    };
    try {
      const foto = e.foto.files[0];
      if (foto) datos.foto = await ApiCliente.leerArchivo(foto);
      await this.api.llamar("agregarCancha", datos);
      this.reiniciarFormulario();
      await this.recargarCanchas();
      await this.ventana.mostrar("La cancha se publicó y ya está disponible para los jugadores.");
    } catch (error) {
      this.mostrarTexto(e.error, error.message);
    } finally {
      e.botonGuardar.disabled = false;
    }
  }

  configurarEventos() {
    const e = this.elementos;
    e.formulario.addEventListener("submit", (evento) => this.guardar(evento));
    e.foto.addEventListener("change", () => this.revisarFoto());
    this.eliminacion.conectar(e.lista);
    this.conectarCerrarSesion(this.$("#logout-button"));
  }
}

new AgregarCanchaPagina();
