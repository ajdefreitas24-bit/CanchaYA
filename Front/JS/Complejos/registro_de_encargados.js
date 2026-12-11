/**
 * Base común del Sprint 2. Página Complejos/encargados.html.
 * El dueño del complejo crea la cuenta de su encargado (nombre, correo y contraseña)
 * y ve la lista de sus encargados. Acciones de la API: «listarEncargados» y «registrarEncargado».
 */
class RegistroDeEncargadosPagina extends Pagina {
  constructor() {
    super();
    this.elementos = {
      formulario: this.$("#manager-form"),
      error: this.$("#manager-form-error"),
      boton: this.$("#save-manager"),
      lista: this.$("#managers-list")
    };
    this.elementos.formulario.addEventListener("submit", (evento) => this.registrar(evento));
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion("complejo"))) return;
    await this.cargar();
  }

  async cargar() {
    try {
      const { encargados } = await this.api.llamar("listarEncargados");
      this.mostrar(encargados);
    } catch (error) {
      this.mostrarTexto(this.elementos.error, error.message);
    }
  }

  mostrar(encargados) {
    this.elementos.lista.innerHTML = encargados.length ? encargados.map((encargado) => `
      <article class="request-card">
        <div><strong>${Formato.escaparHTML(encargado.nombre)}</strong>
        <span>${Formato.escaparHTML(encargado.correo)}</span></div>
        <span class="status-label">Encargado</span>
      </article>`).join("") : '<p class="request-empty">Todavía no has registrado encargados.</p>';
  }

  async registrar(evento) {
    evento.preventDefault();
    const formulario = this.elementos.formulario;
    this.limpiarErroresDeCampos(formulario);
    this.mostrarTexto(this.elementos.error);
    this.elementos.boton.disabled = true;
    try {
      await this.api.llamar("registrarEncargado", {
        nombre: formulario.elements.nombre.value,
        correo: formulario.elements.correo.value,
        password: formulario.elements.password.value
      });
      formulario.reset();
      await this.cargar();
      await this.ventana.mostrar("La cuenta del encargado quedó creada. Ya puede iniciar sesión con su correo.");
    } catch (error) {
      this.mostrarErroresDeCampos(formulario, error.datos?.errores);
      this.mostrarTexto(this.elementos.error, error.message);
    } finally {
      this.elementos.boton.disabled = false;
    }
  }
}

new RegistroDeEncargadosPagina();
