/**
 * Historia «Modificar cancha» (épica Canchas, Sprint 2). Página Canchas/modificar_cancha.html.
 * Actor: Dueño del complejo. Abre la cancha elegida en «Mis canchas» (llega como ?id=...),
 * muestra el formulario lleno con los datos actuales y envía los cambios.
 * Habla con la API (POST /api) con las acciones «listarDeportes», «listarUbicaciones»,
 * «listarCanchasDelComplejo» y «modificarCancha».
 */
class EditorDeCanchaPagina extends Pagina {
  constructor() {
    super();
    this.canchaId = new URLSearchParams(window.location.search).get("id"); // cancha que se va a modificar
    this.cancha = null;                                                       // datos actuales de esa cancha
    this.elementos = {
      formulario: this.$("#court-form"),
      deporte: this.$("#court-sport"),
      nombre: this.$("#court-name"),
      ubicacion: this.$("#court-location"),
      capacidad: this.$("#court-capacity"),
      precio: this.$("#court-price"),
      foto: this.$("#court-photo"),
      vistaPrevia: this.$("#court-photo-preview"),
      error: this.$("#court-form-error"),
      botonGuardar: this.$("#save-court")
    };
    this.configurarEventos();
    this.iniciar();
  }

  /** Carga los catálogos y la cancha; solo se pueden modificar canchas del propio complejo. */
  async iniciar() {
    if (!(await this.exigirSesion("complejo"))) return;
    try {
      const [{ deportes }, { ubicaciones }, misCanchas] = await Promise.all([
        this.api.llamar("listarDeportes"),
        this.api.llamar("listarUbicaciones"),
        this.api.llamar("listarCanchasDelComplejo")
      ]);
      this.cancha = misCanchas.canchas.find((cancha) => cancha.id === this.canchaId) || null;
      if (!this.cancha) {
        await this.ventana.mostrar("No se encontró esa cancha en tu complejo.");
        window.location.assign("/HTML/Canchas/agregar_cancha.html");
        return;
      }
      this.llenarOpciones(deportes.filter((deporte) => misCanchas.deportes.includes(deporte.id)), ubicaciones);
      this.mostrarDatosActuales();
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

  /** Llena el formulario con los datos que la cancha tiene ahora. */
  mostrarDatosActuales() {
    const e = this.elementos;
    e.deporte.value = this.cancha.deporteId;
    e.nombre.value = this.cancha.nombre;
    e.ubicacion.value = this.cancha.ubicacionSector;
    e.capacidad.value = this.cancha.capacidadPersonas;
    e.precio.value = this.cancha.precioPorHora;
    if (this.cancha.fotoUrl) {
      e.vistaPrevia.src = this.cancha.fotoUrl;
      e.vistaPrevia.hidden = false;
    }
  }

  /** Revisa en el navegador el tipo y el tamaño de la foto nueva antes de enviarla. */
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

  /** Envía los cambios; el servidor vuelve a validar todo antes de guardar. */
  async guardar(evento) {
    evento.preventDefault();
    const e = this.elementos;
    this.mostrarTexto(e.error);
    e.botonGuardar.disabled = true;
    const datos = {
      id: this.canchaId,
      deporteId: e.deporte.value,
      nombre: e.nombre.value,
      ubicacion: e.ubicacion.value,
      capacidad: Number(e.capacidad.value),
      precioPorHora: Number(e.precio.value)
    };
    try {
      const foto = e.foto.files[0];
      if (foto) datos.foto = await ApiCliente.leerArchivo(foto);
      await this.api.llamar("modificarCancha", datos);
      await this.ventana.mostrar("La información de la cancha se actualizó.");
      window.location.assign("/HTML/Canchas/agregar_cancha.html");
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
    this.conectarCerrarSesion(this.$("#logout-button"));
  }
}

new EditorDeCanchaPagina();
