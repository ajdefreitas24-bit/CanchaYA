/**
 * Ayuda SOLO para las pruebas automáticas del Sprint 2 (npm test).
 * Clase ClienteDePrueba: habla con la API única (POST /api con { accion, datos }),
 * igual que ApiCliente en el navegador, y trae los pasos que repiten las pruebas
 * (crear un complejo aprobado, crear un jugador, iniciar sesión).
 */
class ClienteDePrueba {
  constructor(baseUrl) {
    this.baseUrl = baseUrl; // dirección del servidor de prueba, por ejemplo http://127.0.0.1:1234
    this.contador = 0;      // para inventar correos y RIF distintos en cada prueba
  }

  /** Llama una acción de la API y devuelve el código HTTP y el JSON de respuesta. */
  async llamar(accion, datos = {}, token = null) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const respuesta = await globalThis.fetch(`${this.baseUrl}/api`, {
      method: "POST",
      headers,
      body: JSON.stringify({ accion, datos })
    });
    return { status: respuesta.status, json: await respuesta.json().catch(() => ({})) };
  }

  async iniciarSesion(correo, password) {
    return (await this.llamar("iniciarSesion", { correo, password })).json.token;
  }

  /** Registra un complejo, el administrador lo aprueba y devuelve el token del dueño. */
  async complejoAprobado(deportes = ["futbol"]) {
    this.contador += 1;
    const n = String(Date.now() % 100000000).padStart(8, "0");
    const correo = `complejo${this.contador}-${n}@example.com`;
    const rif = `J-${n}-${this.contador % 10}`;
    const registro = await this.llamar("registrarComplejo", {
      nombre: "Dueño de Prueba", cedula: "V-1234567", telefono: "0412-1234567", correo, password: "clave12345",
      nombreComplejo: `Complejo ${this.contador}`, rif, direccion: "Calle 1, Chacao", zona: "Chacao", deportes
    });
    if (registro.status !== 201) throw new Error(`No se pudo registrar el complejo: ${JSON.stringify(registro.json)}`);
    const admin = await this.iniciarSesion("admin@canchaya.com", "admin12345");
    const { solicitudes } = (await this.llamar("listarSolicitudesDeComplejos", {}, admin)).json;
    const solicitud = solicitudes.find((item) => item.correo === correo);
    await this.llamar("decidirSolicitudDeComplejo", { id: solicitud.id, estado: "Aprobado" }, admin);
    return this.iniciarSesion(correo, "clave12345");
  }

  /** Crea una cuenta de jugador y devuelve su token. */
  async jugador() {
    this.contador += 1;
    const respuesta = await this.llamar("registrarUsuario", {
      nombre: "Jugador de Prueba", correo: `jugador${this.contador}-${Date.now()}@example.com`, password: "clave12345"
    });
    return respuesta.json.token;
  }

  /** El dueño registra un encargado para su complejo; devuelve el token del encargado. */
  async encargado(tokenDueno) {
    this.contador += 1;
    const correo = `encargado${this.contador}-${Date.now()}@example.com`;
    const respuesta = await this.llamar("registrarEncargado", { nombre: "Encargado de Prueba", correo, password: "clave12345" }, tokenDueno);
    if (respuesta.status !== 201) throw new Error(`No se pudo registrar el encargado: ${JSON.stringify(respuesta.json)}`);
    return this.iniciarSesion(correo, "clave12345");
  }

  /** Publica una cancha (fútbol en Chacao por defecto) y devuelve la cancha. */
  async cancha(tokenDueno, datos = {}) {
    this.contador += 1;
    const respuesta = await this.llamar("agregarCancha", {
      deporteId: "futbol", nombre: `Cancha ${this.contador}`, ubicacion: "Chacao", capacidad: 10, precioPorHora: 20,
      foto: ClienteDePrueba.FOTO, ...datos
    }, tokenDueno);
    if (respuesta.status !== 201) throw new Error(`No se pudo crear la cancha: ${JSON.stringify(respuesta.json)}`);
    return respuesta.json.cancha;
  }

  /** Agrega un horario a una cancha y devuelve el horario. */
  async horario(token, canchaId, fecha, horaInicio = "18:00", horaFin = "20:00") {
    const respuesta = await this.llamar("agregarHorario", { canchaId, fecha, horaInicio, horaFin }, token);
    if (respuesta.status !== 201) throw new Error(`No se pudo crear el horario: ${JSON.stringify(respuesta.json)}`);
    return respuesta.json.horario;
  }

  /**
   * Hace el flujo completo de Reservar cancha + Pagar adelanto, y el complejo la confirma.
   * Devuelve el id de la reserva confirmada.
   */
  async reservaConfirmada(tokenJugador, tokenDueno, canchaId, fecha, horas = ["18:00"]) {
    const bloqueo = await this.llamar("bloquearHorarios", { canchaId, fecha, horarios: horas }, tokenJugador);
    if (bloqueo.status !== 201) throw new Error(`No se pudo reservar: ${JSON.stringify(bloqueo.json)}`);
    const id = bloqueo.json.reservaId;
    await this.llamar("validarReserva", {
      id, nombre: "Ana Pérez", cedula: "12345678", correo: "ana@example.com", telefono: "04121234567", jugadores: 2
    }, tokenJugador);
    await this.llamar("enviarReferenciaPago", { id, imagen: ClienteDePrueba.FOTO, nombreArchivo: "ref.png" }, tokenJugador);
    const decision = await this.llamar("decidirReserva", { id, decision: "confirmada" }, tokenDueno);
    if (decision.status !== 200) throw new Error(`No se pudo confirmar: ${JSON.stringify(decision.json)}`);
    return id;
  }

  /** Un día del mes pasado (el 15), para probar comisiones de meses terminados. */
  fechaDelMesPasado() {
    const fecha = new Date();
    fecha.setDate(1);
    fecha.setMonth(fecha.getMonth() - 1);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-15`;
  }

  /** Fecha AAAA-MM-DD dentro de «dias» días. */
  fechaMas(dias) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
  }
}

/** Foto PNG mínima (1x1) que sirve para las pruebas. */
ClienteDePrueba.FOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Xa8AAAAASUVORK5CYII=";

module.exports = { ClienteDePrueba };
