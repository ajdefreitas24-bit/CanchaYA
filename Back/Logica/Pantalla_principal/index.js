const express = require("express");
const path = require("node:path");
const deportes = require("../../Datos/Canchas/catalogo");
const db = require("../../Datos/Reservas/conexion");
const { bloqueoDeHorarios } = require("../Horarios/bloquear_horario");
const { autenticacion } = require("../Usuarios/autenticacion");

// La API: el único punto de comunicación entre el Front y el Back (Back/API/api.js).
const { ApiCanchaYA } = require("../../API/api");

/**
 * Servidor HTTP de CanchaYA. Configura Express, sirve el frontend, ofrece los
 * métodos que comparten todas las historias (sesión, fechas, canchas, imágenes)
 * y monta la API: una sola dirección, POST /api, que reparte cada acción a su historia.
 */
class ServidorCanchaYA {
  constructor() {
    this.app = express();
    this.port = Number(process.env.PORT) || 3000;
    this.frontPath = path.resolve(__dirname, "../../../Front");
    this.app.use(express.json({ limit: "8mb" }));
    this.app.use(express.static(this.frontPath));
    this.requerirJugador = this.requerirTipo("jugador", "Esta acción está disponible para cuentas de jugador.");
    this.requerirComplejo = this.requerirTipo("complejo", "Esta acción está disponible para cuentas de complejo.");
    this.requerirAdministrador = this.requerirTipo("administrador", "Esta acción está disponible solo para el administrador.");
    // Sprint 2: el encargado del complejo tiene su propia cuenta.
    this.requerirEncargado = this.requerirTipo("encargado", "Esta acción está disponible para el encargado del complejo.");
    this.requerirPersonalDelComplejo = this.requerirTipo(
      ["complejo", "encargado"], "Esta acción está disponible para el dueño o el encargado del complejo."
    );

    // Toda la comunicación con el Front pasa por esta API.
    this.api = new ApiCanchaYA(this);
    this.registrarRutas();
  }

  /** Convierte la fecha del servidor a AAAA-MM-DD sin aplicar desplazamientos UTC. */
  fechaLocal(fecha = new Date()) {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
  }

  /** Valida una fecha civil real y evita que fechas imposibles pasen como válidas. */
  parsearFecha(valor) {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      return null;
    }

    const [anio, mes, dia] = valor.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    return fecha.getFullYear() === anio
      && fecha.getMonth() === mes - 1
      && fecha.getDate() === dia
      ? fecha
      : null;
  }

  /** Días entre hoy y la fecha indicada (negativo si ya pasó). */
  diasDesdeHoy(fecha) {
    const hoy = this.parsearFecha(this.fechaLocal());
    return Math.round((fecha.getTime() - hoy.getTime()) / 86400000);
  }

  /** Busca una cookie por nombre, separando las cookies HTTP recibidas. */
  leerCookie(req, nombre) {
    const cookies = req.headers.cookie || "";
    const cookie = cookies.split(";").map((parte) => parte.trim())
      .find((parte) => parte.startsWith(`${nombre}=`));
    return cookie ? cookie.slice(nombre.length + 1) : null;
  }

  /** Acepta el token bearer usado por las pestañas y como alternativa una cookie. */
  leerTokenSesion(req) {
    const autorizacion = req.headers.authorization || "";
    const coincidencia = /^Bearer ([A-Za-z0-9_-]+)$/.exec(autorizacion);
    return coincidencia ? coincidencia[1] : this.leerCookie(req, "canchaya_session");
  }

  /** Invalida la cookie de sesión anterior al usar el flujo de token por pestaña. */
  limpiarCookieSesion(res, req) {
    const segura = req.secure ? "; Secure" : "";
    res.setHeader(
      "Set-Cookie",
      `canchaya_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${segura}`
    );
  }

  /**
   * Middleware de autorización: resuelve la sesión y exige el rol indicado (uno o varios).
   * También deja en req.complejoId el complejo con el que trabaja la cuenta:
   * el suyo si es la cuenta del complejo, o el complejo donde trabaja si es un encargado.
   */
  requerirTipo(tipos, mensaje) {
    const permitidos = Array.isArray(tipos) ? tipos : [tipos];
    return (req, res, next) => {
      const usuario = autenticacion.obtenerUsuarioDeSesion(this.leerTokenSesion(req));
      if (!usuario) {
        return res.status(401).json({ error: "Inicia sesión para continuar." });
      }
      if (!permitidos.includes(usuario.tipo)) {
        return res.status(403).json({ error: mensaje });
      }
      req.usuario = usuario;
      req.complejoId = autenticacion.complejoDeLaCuenta(usuario);
      next();
    };
  }

  // La tabla canchas es la fuente persistente; el catálogo solo resuelve los metadatos del deporte.
  /** Convierte una fila SQL de cancha al objeto público usado por API e interfaz. */
  buscarCancha(id) {
    const fila = db.prepare(`
      SELECT c.*, u.nombre AS complejo
      FROM canchas c
      JOIN usuarios u ON u.id = c.complejo_id
      WHERE c.id = ?
    `).get(id);
    if (!fila) return null;

    const deporte = deportes.find((elemento) => elemento.id === fila.deporte_id);
    if (!deporte) return null;
    return {
      id: fila.id,
      nombre: fila.nombre,
      complejo: fila.complejo,
      complejoId: fila.complejo_id,
      ubicacion: fila.ubicacion,
      ubicacionSector: fila.ubicacion.split(",")[0],
      superficie: "No especificada",
      capacidad: `${fila.capacidad} personas`,
      capacidadPersonas: fila.capacidad,
      precioPorHora: fila.precio_por_hora,
      fotoUrl: fila.foto_data || null, // la foto viaja como dato (data URL); no hay una ruta aparte
      deporte: deporte.nombre,
      deporteId: deporte.id,
      icono: deporte.icono
    };
  }

  // Comprueba formato, tamaño y firma del archivo; no confía solo en el tipo MIME del navegador.
  /**
   * Decodifica una imagen PNG/JPEG/WEBP y revisa tamaño y firma del archivo,
   * para no confiar únicamente en el MIME declarado por el navegador.
   */
  obtenerExtensionImagen(dataUrl) {
    if (typeof dataUrl !== "string") return null;
    const coincidencia = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
    if (!coincidencia) return null;

    const contenido = Buffer.from(coincidencia[2], "base64");
    if (contenido.length === 0 || contenido.length > 5 * 1024 * 1024) return null;
    if (contenido.toString("base64") !== coincidencia[2]) return null;

    const formato = coincidencia[1];
    const valido = formato === "png"
      ? contenido.length >= 45
        && contenido.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        && contenido.subarray(-12).equals(Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]))
      : formato === "jpeg"
        ? contenido.length > 4
          && contenido[0] === 0xff && contenido[1] === 0xd8 && contenido[2] === 0xff
          && contenido.at(-2) === 0xff && contenido.at(-1) === 0xd9
        : contenido.subarray(0, 4).toString() === "RIFF"
          && contenido.subarray(8, 12).toString() === "WEBP"
          && contenido.length >= 30
          && contenido.readUInt32LE(4) + 8 === contenido.length;
    return valido ? { extension: formato === "jpeg" ? "jpg" : formato, contenido } : null;
  }

  /**
   * Registra la página principal, luego la API (la única ruta POST /api,
   * en Back/API/api.js) y al final el manejador de errores.
   */
  registrarRutas() {
    // Entrega el documento principal que inicia la aplicación del navegador.
    this.app.get("/", (req, res) => {
      res.sendFile(path.join(this.frontPath, "HTML", "Pantalla_principal", "index.html"));
    });

    // Toda la comunicación con el Front pasa por POST /api (clase ApiCanchaYA).
    this.api.registrar();

    this.app.use((error, req, res, next) => {
      console.error(error);
      res.status(500).json({ error: "Ocurrió un error interno. Intenta nuevamente." });
    });
  }

  /** Inicia la limpieza periódica de bloqueos expirados y escucha en el puerto configurado. */
  listen() {
    const cleanup = setInterval(() => bloqueoDeHorarios.limpiarBloqueosVencidos(), 30 * 1000);
    cleanup.unref();
    return this.app.listen(this.port, () => {
      console.log(`CanchaYA disponible en http://localhost:${this.port}`);
    });
  }
}

const application = new ServidorCanchaYA();
autenticacion.crearAdministradorSiNoExiste();

if (require.main === module) {
  application.listen();
}

module.exports = application.app;
