const { autenticacion } = require("../Logica/Usuarios/autenticacion");
const { CatalogoDeCanchas } = require("../Logica/Canchas/catalogo_canchas");
const { AgregarCancha } = require("../Logica/Canchas/agregar_cancha");
const { AgregarHorario } = require("../Logica/Horarios/agregar_horario");
const { RegistrarComplejo } = require("../Logica/Complejos/registrar_complejo");
const { pagarAdelanto } = require("../Logica/Pagos/registrar_pago");
const { VerificarPago } = require("../Logica/Pagos/verificar_pago");
const { BuscarPorZona } = require("../Logica/Canchas/buscar_por_zona");
const { VerHorariosDisponibles } = require("../Logica/Horarios/ver_horarios_disponibles");
const { reservarCancha } = require("../Logica/Reservas/reservar_cancha");
const { CancelarReserva } = require("../Logica/Reservas/cancelar_reserva");
const { VerSolicitudes } = require("../Logica/Solicitudes/ver_solicitudes");
const { ModificarSolicitudes } = require("../Logica/Solicitudes/modificar_solicitudes");

/**
 * API de CanchaYA: UNA SOLA dirección para toda la comunicación entre el Front y el Back.
 *
 *   Front (interfaz)                          API (este archivo)               Lógica (reglas)
 *   api.llamar("agregarHorario", datos) ->  POST /api {accion, datos}  ->  AgregarHorario.atenderAgregarHorario()
 *
 * El Front siempre hace POST /api con un JSON de la forma:
 *     { "accion": "agregarHorario", "datos": { "canchaId": "...", "fecha": "2026-11-25", ... } }
 * La API busca la acción en la TABLA DE ACCIONES de abajo, revisa quién puede usarla
 * (sin sesión, jugador, complejo o administrador) y le pasa los datos al método
 * de la historia que la atiende. La API no tiene reglas de negocio: solo reparte.
 * La respuesta es JSON con un código HTTP (200/201 bien; 400, 401, 403, 404, 409 o 422 error).
 */
class ApiCanchaYA {
  constructor(servidor) {
    this.servidor = servidor;

    // Una instancia por historia de usuario (capa de lógica).
    this.autenticacion = autenticacion; // Sesión (compartida)
    this.catalogo = new CatalogoDeCanchas(); // Datos comunes: deportes, sectores y canchas
    this.agregarCancha = new AgregarCancha(); // Joseph
    this.agregarHorario = new AgregarHorario(); // Joseph
    this.registrarComplejo = new RegistrarComplejo(); // Nicole
    this.pagarAdelanto = pagarAdelanto; // Nicole
    this.verificarPago = new VerificarPago(); // Nicole (complemento de Pagar adelanto)
    this.buscarPorZona = new BuscarPorZona(); // Manuel
    this.verHorarios = new VerHorariosDisponibles(); // Manuel (también lo usa Reservar cancha)
    this.reservarCancha = reservarCancha; // Álvaro
    this.cancelarReserva = new CancelarReserva(); // Álvaro
    this.verSolicitudes = new VerSolicitudes(); // David
    this.modificarSolicitudes = new ModificarSolicitudes(); // David

    // Cada clase de lógica se conecta con el servidor para usar sus ayudas comunes (fechas, canchas, imágenes...).
    for (const historia of this.historias()) {
      historia.conectar(servidor);
    }
    this.tabla = new Map(this.acciones().map(([accion, quien, clase, metodo]) => [accion, { quien, clase, metodo }]));
  }

  /** Las clases de lógica que atienden acciones de la API. */
  historias() {
    return [
      this.autenticacion, this.catalogo, this.agregarCancha, this.agregarHorario, this.registrarComplejo,
      this.pagarAdelanto, this.verificarPago, this.buscarPorZona, this.verHorarios,
      this.reservarCancha, this.cancelarReserva, this.verSolicitudes, this.modificarSolicitudes
    ];
  }

  /**
   * TABLA DE ACCIONES: toda la comunicación Front <-> Back en un solo lugar.
   * Formato: [acción, quién puede usarla, clase que la atiende, método de esa clase].
   */
  acciones() {
    return [
      // ---- Sesión ----
      ["verSesion", "todos", this.autenticacion, "atenderSesion"],
      ["registrarUsuario", "todos", this.autenticacion, "atenderRegistro"],
      ["iniciarSesion", "todos", this.autenticacion, "atenderInicioDeSesion"],
      ["cerrarSesion", "todos", this.autenticacion, "atenderCierreDeSesion"],

      // ---- Comunes: catálogos y datos de una cancha ----
      ["listarDeportes", "todos", this.catalogo, "atenderDeportes"],
      ["listarUbicaciones", "todos", this.catalogo, "atenderUbicaciones"],
      ["buscarCanchasPorDeporte", "todos", this.catalogo, "atenderCanchas"],
      ["verCancha", "todos", this.catalogo, "atenderCancha"],

      // ---- Épica Complejos: Registrar complejo (Nicole) ----
      ["verFormularioComplejo", "todos", this.registrarComplejo, "atenderFormulario"],
      ["registrarComplejo", "todos", this.registrarComplejo, "atenderRegistro"],

      // ---- Épica Canchas: Agregar cancha (Joseph) ----
      ["listarCanchasDelComplejo", "complejo", this.agregarCancha, "atenderListarCanchas"],
      ["agregarCancha", "complejo", this.agregarCancha, "atenderAgregarCancha"],
      ["editarCancha", "complejo", this.agregarCancha, "atenderEditarCancha"],

      // ---- Épica Horarios: Agregar horario (Joseph) ----
      ["listarHorariosDelComplejo", "complejo", this.agregarHorario, "atenderListarHorarios"],
      ["agregarHorario", "complejo", this.agregarHorario, "atenderAgregarHorario"],

      // ---- Épica Canchas: Buscar por zona (Manuel) ----
      ["buscarCanchasPorZona", "todos", this.buscarPorZona, "atenderBuscarPorZona"],

      // ---- Épica Horarios: Ver horarios disponibles (Manuel) ----
      ["verHorariosDisponibles", "todos", this.verHorarios, "atenderDisponibilidad"],

      // ---- Épica Reservas: Reservar cancha (Álvaro) ----
      ["bloquearHorarios", "jugador", this.reservarCancha, "atenderBloquear"],
      ["verReserva", "jugador", this.reservarCancha, "atenderVerReserva"],
      ["renovarBloqueo", "jugador", this.reservarCancha, "atenderLatido"],
      ["liberarReserva", "jugador", this.reservarCancha, "atenderLiberar"],
      ["validarReserva", "jugador", this.reservarCancha, "atenderValidar"],

      // ---- Épica Reservas: Cancelar reserva (Álvaro) ----
      ["listarReservasDelJugador", "jugador", this.cancelarReserva, "atenderListarReservaciones"],
      ["cancelarReserva", "jugador", this.cancelarReserva, "atenderCancelar"],

      // ---- Épica Pagos: Pagar adelanto (Nicole) ----
      ["verPago", "jugador", this.pagarAdelanto, "atenderVerPago"],
      ["enviarReferenciaPago", "jugador", this.pagarAdelanto, "atenderEnviarReferencia"],

      // ---- Épica Pagos: el complejo verifica el pago y el jugador ve el resultado (Nicole) ----
      ["listarSolicitudesDeReserva", "complejo", this.verificarPago, "atenderListarSolicitudes"],
      ["verSolicitudDeReserva", "complejo", this.verificarPago, "atenderVerSolicitud"],
      ["verReferenciaPago", "complejo", this.verificarPago, "atenderVerReferencia"],
      ["decidirReserva", "complejo", this.verificarPago, "atenderDecision"],
      ["listarReservasDelComplejo", "complejo", this.verificarPago, "atenderReservasDelComplejo"],
      ["verEstadoReserva", "jugador", this.verificarPago, "atenderEstadoReserva"],
      ["listarNotificaciones", "jugador", this.verificarPago, "atenderNotificaciones"],

      // ---- Épica Complejos: Ver y Modificar solicitudes (David) ----
      ["listarSolicitudesDeComplejos", "administrador", this.verSolicitudes, "atenderListarSolicitudes"],
      ["verSolicitudDeComplejo", "administrador", this.verSolicitudes, "atenderVerSolicitud"],
      ["decidirSolicitudDeComplejo", "administrador", this.modificarSolicitudes, "atenderDecision"]
    ];
  }

  /** Guardia de permisos según quién puede usar la acción (null = cualquiera). */
  guardia(quien) {
    const guardias = {
      jugador: this.servidor.requerirJugador,
      complejo: this.servidor.requerirComplejo,
      administrador: this.servidor.requerirAdministrador
    };
    return guardias[quien] || null;
  }

  /**
   * La única ruta de la API: POST /api. Lee la acción, revisa el permiso y le pasa
   * los datos a la clase que la atiende (las historias leen los datos en req.body).
   */
  atender(req, res, next) {
    const { accion, datos } = req.body || {};
    const entrada = typeof accion === "string" ? this.tabla.get(accion) : undefined;
    if (!entrada) {
      return res.status(404).json({ error: "La acción solicitada no existe." });
    }
    req.body = datos && typeof datos === "object" ? datos : {};

    // Revisa el permiso: sin sesión responde 401 y con otro tipo de cuenta 403.
    const guardia = this.guardia(entrada.quien);
    if (guardia) {
      let permitido = false;
      guardia(req, res, () => { permitido = true; });
      if (!permitido) return;
    }
    return entrada.clase[entrada.metodo](req, res, next);
  }

  /** Monta la única ruta de la API en el servidor. */
  registrar() {
    const { app } = this.servidor;
    app.post("/api", async (req, res, next) => {
      try {
        await this.atender(req, res, next);
      } catch (error) {
        next(error);
      }
    });

    // Cualquier otra dirección /api/... no existe: todo pasa por POST /api.
    app.use("/api", (req, res) => {
      res.status(404).json({ error: "Usa POST /api con una acción." });
    });
  }
}

module.exports = { ApiCanchaYA };
