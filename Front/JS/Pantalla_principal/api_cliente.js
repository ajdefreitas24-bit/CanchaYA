/**
 * Se comunica con el servidor a través de la API de CanchaYA, que tiene UNA SOLA
 * dirección: POST /api. Cada pedido dice qué acción quiere y con qué datos:
 *     api.llamar("agregarHorario", { canchaId, fecha, horaInicio, horaFin })
 *     -> POST /api  { "accion": "agregarHorario", "datos": { ... } }
 * La lista de acciones está en Back/API/api.js. Todas las páginas usan un objeto
 * de esta clase, así el token de la sesión y el manejo de errores se escriben una
 * sola vez. El token se guarda por pestaña (sessionStorage).
 */
class ApiCliente {
  static CLAVE_TOKEN = "canchaya.session";

  /** Token de la sesión de esta pestaña, o null si nadie inició sesión. */
  get token() {
    try {
      return sessionStorage.getItem(ApiCliente.CLAVE_TOKEN);
    } catch {
      return null;
    }
  }

  guardarToken(token) {
    sessionStorage.setItem(ApiCliente.CLAVE_TOKEN, token);
  }

  borrarToken() {
    sessionStorage.removeItem(ApiCliente.CLAVE_TOKEN);
  }

  /** Cabeceras de cada solicitud: agrega el token si hay sesión. */
  cabeceras(extra = {}) {
    const headers = new Headers(extra);
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    return headers;
  }

  /** La única dirección del servidor con la que habla el Front. */
  static DIRECCION = "/api";

  /** Cuerpo del pedido: la acción y sus datos, en JSON. */
  pedido(accion, datos = {}) {
    return {
      method: "POST",
      headers: this.cabeceras({ "Content-Type": "application/json" }),
      body: JSON.stringify({ accion, datos })
    };
  }

  /**
   * Pide una acción a la API y devuelve el JSON de la respuesta. Si el servidor
   * responde con error, lanza un Error con su mensaje, su código (estado)
   * y los datos que envió (por ejemplo, los errores de cada campo).
   */
  async llamar(accion, datos = {}) {
    const respuesta = await fetch(ApiCliente.DIRECCION, this.pedido(accion, datos));
    const resultado = respuesta.status === 204 ? {} : await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      throw Object.assign(new Error(resultado.error || "No se pudo completar la solicitud."), {
        estado: respuesta.status,
        datos: resultado
      });
    }
    return resultado;
  }

  /** Pide una acción aunque la página se esté cerrando (por ejemplo, liberar una reserva). */
  avisarAlSalir(accion, datos = {}) {
    return fetch(ApiCliente.DIRECCION, { ...this.pedido(accion, datos), keepalive: true });
  }

  /** Datos del usuario que inició sesión en esta pestaña, o null. */
  async usuarioActual() {
    const { usuario } = await this.llamar("verSesion");
    return usuario;
  }

  async cerrarSesion() {
    await this.llamar("cerrarSesion");
    this.borrarToken();
  }

  /** Convierte un archivo elegido en el formulario en texto (Data URL) para enviarlo en el JSON. */
  static leerArchivo(archivo) {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.addEventListener("load", () => resolve(lector.result));
      lector.addEventListener("error", () => reject(new Error("No se pudo leer el archivo seleccionado.")));
      lector.readAsDataURL(archivo);
    });
  }
}
