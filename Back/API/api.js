const { autenticacion } = require("../Logica/Usuarios/autenticacion");
const { RegistroDeEncargados } = require("../Logica/Usuarios/registro_de_encargados");
const { CatalogoDeCanchas } = require("../Logica/Canchas/catalogo_canchas");
const { AgregarCancha } = require("../Logica/Canchas/agregar_cancha");
const { EditorDeCanchas } = require("../Logica/Canchas/editor_de_canchas");
const { EliminadorDeCanchas } = require("../Logica/Canchas/eliminador_de_canchas");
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
// ---- Sprint 2 ----
const { EditorDeHorarios } = require("../Logica/Horarios/editor_de_horarios");
const { EliminadorDeHorarios } = require("../Logica/Horarios/eliminador_de_horarios");
const { FichaDeComplejo } = require("../Logica/Canchas/ficha_de_complejo");
const { FiltroPorDeporte } = require("../Logica/Canchas/filtro_por_deporte");
const { EditorDeReservas } = require("../Logica/Reservas/editor_de_reservas");
const { EliminadorDeReservas } = require("../Logica/Reservas/eliminador_de_reservas");
const { BajaDeComplejo } = require("../Logica/Complejos/baja_de_complejo");
const { ConsultaDeSolicitud } = require("../Logica/Complejos/consulta_de_solicitud");
const { ConsultaDePagosPendientes } = require("../Logica/Pagos/consulta_de_pagos_pendientes");
const { PagoDeComision } = require("../Logica/Pagos/pago_de_comision");
const { EliminacionDeSolicitudes } = require("../Logica/Solicitudes/eliminacion_de_solicitudes");
const { ConsultaDeCobros } = require("../Logica/Pagos/consulta_de_cobros");
const { EditorDePagos } = require("../Logica/Pagos/editor_de_pagos");
const { ReporteDeIngresos } = require("../Logica/Pagos/reporte_de_ingresos");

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
    this.registroDeEncargados = new RegistroDeEncargados(); // Base común Sprint 2: cuentas de encargado
    this.catalogo = new CatalogoDeCanchas(); // Datos comunes: deportes, sectores y canchas
    this.agregarCancha = new AgregarCancha(); // Joseph
    this.agregarHorario = new AgregarHorario(); // Joseph
    this.editorDeCanchas = new EditorDeCanchas(); // Joseph (Sprint 2: Modificar cancha)
    this.eliminadorDeCanchas = new EliminadorDeCanchas(); // Joseph (Sprint 2: Eliminar cancha)
    this.registrarComplejo = new RegistrarComplejo(); // Nicole
    this.pagarAdelanto = pagarAdelanto; // Nicole
    this.verificarPago = new VerificarPago(); // Nicole (complemento de Pagar adelanto)
    this.buscarPorZona = new BuscarPorZona(); // Manuel
    this.verHorarios = new VerHorariosDisponibles(); // Manuel (también lo usa Reservar cancha)
    this.reservarCancha = reservarCancha; // Álvaro
    this.cancelarReserva = new CancelarReserva(); // Álvaro
    this.verSolicitudes = new VerSolicitudes(); // David
    this.modificarSolicitudes = new ModificarSolicitudes(); // David

    // ---- Sprint 2: una instancia por historia nueva ----
    this.editorDeHorarios = new EditorDeHorarios(); // Joseph: Modificar horario
    this.fichaDeComplejo = new FichaDeComplejo(); // Manuel: Ver detalles del complejo
    this.filtroPorDeporte = new FiltroPorDeporte(); // Manuel: Filtrar por deporte
    this.eliminadorDeHorarios = new EliminadorDeHorarios(); // Manuel: Eliminar horario
    this.editorDeReservas = new EditorDeReservas(); // Álvaro: Modificar reserva
    this.eliminadorDeReservas = new EliminadorDeReservas(); // Álvaro: Eliminar reserva
    this.bajaDeComplejo = new BajaDeComplejo(); // Álvaro: Eliminar registro
    this.consultaDeSolicitud = new ConsultaDeSolicitud(); // Nicole: Consultar estado de solicitud
    this.consultaDePagosPendientes = new ConsultaDePagosPendientes(); // Nicole: Consultar pagos pendientes
    this.pagoDeComision = new PagoDeComision(); // Nicole: Pagar comisión
    this.eliminacionDeSolicitudes = new EliminacionDeSolicitudes(); // Álvaro: Eliminar solicitudes
    this.consultaDeCobros = new ConsultaDeCobros(); // Nicole: Ver pagos pendientes
    this.editorDePagos = new EditorDePagos(); // Joseph: Modificar pagos
    this.reporteDeIngresos = new ReporteDeIngresos(); // Manuel: Generar reporte de ingresos

    // Cada clase de lógica se conecta con el servidor para usar sus ayudas comunes (fechas, canchas, imágenes...).
    for (const historia of this.historias()) {
      historia.conectar(servidor);
    }
    this.tabla = new Map(this.acciones().map(([accion, quien, clase, metodo]) => [accion, { quien, clase, metodo }]));
  }

  /** Las clases de lógica que atienden acciones de la API. */
  historias() {
    return [
      this.autenticacion, this.registroDeEncargados, this.catalogo, this.agregarCancha, this.agregarHorario, this.editorDeCanchas, this.eliminadorDeCanchas,
      this.registrarComplejo,
      this.pagarAdelanto, this.verificarPago, this.buscarPorZona, this.verHorarios,
      this.reservarCancha, this.cancelarReserva, this.verSolicitudes, this.modificarSolicitudes,
      // Sprint 2
      this.editorDeHorarios, this.fichaDeComplejo, this.filtroPorDeporte, this.eliminadorDeHorarios,
      this.editorDeReservas, this.eliminadorDeReservas, this.bajaDeComplejo, this.consultaDeSolicitud,
      this.consultaDePagosPendientes, this.pagoDeComision, this.eliminacionDeSolicitudes, this.consultaDeCobros,
      this.editorDePagos, this.reporteDeIngresos
    ];
  }

  /**
   * TABLA DE ACCIONES: toda la comunicación Front <-> Back en un solo lugar.
   * Formato: [acción, quién puede usarla, clase que la atiende, método de esa clase].
   * «personalDelComplejo» = la cuenta del complejo (dueño) o la de su encargado (solo Agregar horario, del Sprint 1).
   * «encargado» = solo el encargado del complejo, como dice el backlog del Sprint 2
   *   (Modificar y Eliminar horario, Modificar y Eliminar reserva).
   */
  acciones() {
    return [
      // ---- Sesión ----
      ["verSesion", "todos", this.autenticacion, "atenderSesion"],
      ["registrarUsuario", "todos", this.autenticacion, "atenderRegistro"],
      ["iniciarSesion", "todos", this.autenticacion, "atenderInicioDeSesion"],
      ["cerrarSesion", "todos", this.autenticacion, "atenderCierreDeSesion"],

      // ---- Base común Sprint 2: el dueño registra a sus encargados ----
      ["listarEncargados", "complejo", this.registroDeEncargados, "atenderListarEncargados"],
      ["registrarEncargado", "complejo", this.registroDeEncargados, "atenderRegistrarEncargado"],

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

      // ---- Épica Canchas: Modificar cancha (Joseph, Sprint 2) ----
      ["modificarCancha", "complejo", this.editorDeCanchas, "atenderModificarCancha"],

      // ---- Épica Canchas: Eliminar cancha (Joseph, Sprint 2) ----
      ["eliminarCancha", "complejo", this.eliminadorDeCanchas, "atenderEliminarCancha"],

      // ---- Épica Horarios: Agregar horario (Joseph) ----
      ["listarHorariosDelComplejo", "personalDelComplejo", this.agregarHorario, "atenderListarHorarios"],
      ["agregarHorario", "personalDelComplejo", this.agregarHorario, "atenderAgregarHorario"],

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
      ["decidirSolicitudDeComplejo", "administrador", this.modificarSolicitudes, "atenderDecision"],

      // =================== SPRINT 2 ===================
      // ---- Épica Horarios: Modificar horario (Joseph) y Eliminar horario (Manuel) ----
      ["modificarHorario", "encargado", this.editorDeHorarios, "atenderModificarHorario"],
      ["eliminarHorario", "encargado", this.eliminadorDeHorarios, "atenderEliminarHorario"],

      // ---- Épica Canchas: Ver detalles del complejo y Filtrar por deporte (Manuel) ----
      ["verDetallesDelComplejo", "todos", this.fichaDeComplejo, "atenderVerDetalles"],
      ["filtrarCanchasPorDeporte", "todos", this.filtroPorDeporte, "atenderFiltrar"],

      // ---- Épica Reservas: Modificar reserva y Eliminar reserva (Álvaro) ----
      ["listarReservasRecibidas", "encargado", this.editorDeReservas, "atenderListarRecibidas"],
      ["modificarReserva", "encargado", this.editorDeReservas, "atenderModificarReserva"],
      ["eliminarReserva", "encargado", this.eliminadorDeReservas, "atenderEliminarReserva"],

      // ---- Épica Complejos: Eliminar registro (Álvaro) y Consultar estado de solicitud (Nicole) ----
      ["eliminarRegistroDeComplejo", "complejo", this.bajaDeComplejo, "atenderEliminarRegistro"],
      ["consultarEstadoDeSolicitud", "todos", this.consultaDeSolicitud, "atenderConsultar"],

      // ---- Épica Pagos: Consultar pagos pendientes y Pagar comisión (Nicole) ----
      ["consultarPagosPendientes", "complejo", this.consultaDePagosPendientes, "atenderConsultar"],
      ["pagarComision", "complejo", this.pagoDeComision, "atenderPagar"],

      // ---- Épica Complejos: Eliminar solicitudes (Álvaro) ----
      ["eliminarSolicitudDeComplejo", "administrador", this.eliminacionDeSolicitudes, "atenderEliminar"],

      // ---- Épica Pagos: Ver pagos pendientes (Nicole), Modificar pagos (Joseph) y Generar reporte de ingresos (Manuel) ----
      ["verPagosPendientes", "administrador", this.consultaDeCobros, "atenderVerPendientes"],
      ["modificarPago", "administrador", this.editorDePagos, "atenderModificar"],
      ["generarReporteDeIngresos", "administrador", this.reporteDeIngresos, "atenderGenerar"]
    ];
  }

  /** Guardia de permisos según quién puede usar la acción (null = cualquiera). */
  guardia(quien) {
    const guardias = {
      jugador: this.servidor.requerirJugador,
      complejo: this.servidor.requerirComplejo,
      encargado: this.servidor.requerirEncargado,
      personalDelComplejo: this.servidor.requerirPersonalDelComplejo,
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
