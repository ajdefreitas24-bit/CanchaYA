/**
 * Ayuda SOLO para las pruebas automáticas (npm test).
 *
 * Las pruebas se escribieron con direcciones fáciles de leer, por ejemplo
 * "POST /api/complejo/horarios". Desde que toda la comunicación pasa por una sola
 * API, el servidor solo acepta POST /api con { accion, datos }. Esta ayuda
 * convierte cada pedido de las pruebas en la acción equivalente, así las pruebas
 * siguen comprobando todas las reglas a través de la API única.
 */
const TRADUCCIONES = [
  ["GET", /^\/api\/auth\/session$/, "verSesion"],
  ["POST", /^\/api\/auth\/register$/, "registrarUsuario"],
  ["POST", /^\/api\/auth\/login$/, "iniciarSesion"],
  ["POST", /^\/api\/auth\/logout$/, "cerrarSesion"],
  ["GET", /^\/api\/deportes$/, "listarDeportes"],
  ["GET", /^\/api\/ubicaciones$/, "listarUbicaciones"],
  ["GET", /^\/api\/canchas$/, "buscarCanchasPorDeporte"],
  ["GET", /^\/api\/canchas\/zona\/(?<zona>[^/]+)$/, "buscarCanchasPorZona"],
  ["GET", /^\/api\/canchas\/(?<id>[^/]+)\/disponibilidad$/, "verHorariosDisponibles"],
  ["GET", /^\/api\/canchas\/(?<id>[^/]+)$/, "verCancha"],
  ["GET", /^\/api\/complejos\/formulario$/, "verFormularioComplejo"],
  ["POST", /^\/api\/complejos\/registro$/, "registrarComplejo"],
  ["GET", /^\/api\/complejo\/canchas$/, "listarCanchasDelComplejo"],
  ["POST", /^\/api\/complejo\/canchas$/, "agregarCancha"],
  ["PATCH", /^\/api\/complejo\/canchas\/(?<id>[^/]+)$/, "modificarCancha"],
  ["GET", /^\/api\/complejo\/horarios$/, "listarHorariosDelComplejo"],
  ["POST", /^\/api\/complejo\/horarios$/, "agregarHorario"],
  ["POST", /^\/api\/reservas\/bloquear$/, "bloquearHorarios"],
  ["GET", /^\/api\/reservas\/(?<id>[^/]+)$/, "verReserva"],
  ["POST", /^\/api\/reservas\/(?<id>[^/]+)\/latido$/, "renovarBloqueo"],
  ["POST", /^\/api\/reservas\/(?<id>[^/]+)\/liberar$/, "liberarReserva"],
  ["POST", /^\/api\/reservas\/(?<id>[^/]+)\/validar$/, "validarReserva"],
  ["GET", /^\/api\/jugador\/reservaciones$/, "listarReservasDelJugador"],
  ["POST", /^\/api\/jugador\/reservaciones\/(?<id>[^/]+)\/cancelar$/, "cancelarReserva"],
  ["GET", /^\/api\/pagos\/(?<id>[^/]+)$/, "verPago"],
  ["POST", /^\/api\/pagos\/(?<id>[^/]+)\/referencia$/, "enviarReferenciaPago"],
  ["GET", /^\/api\/complejo\/solicitudes$/, "listarSolicitudesDeReserva"],
  ["GET", /^\/api\/complejo\/solicitudes\/(?<id>[^/]+)$/, "verSolicitudDeReserva"],
  ["GET", /^\/api\/complejo\/solicitudes\/(?<id>[^/]+)\/referencia$/, "verReferenciaPago"],
  ["POST", /^\/api\/complejo\/solicitudes\/(?<id>[^/]+)\/decision$/, "decidirReserva"],
  ["GET", /^\/api\/complejo\/reservaciones$/, "listarReservasDelComplejo"],
  ["GET", /^\/api\/jugador\/reservas\/(?<id>[^/]+)\/estado$/, "verEstadoReserva"],
  ["GET", /^\/api\/jugador\/notificaciones$/, "listarNotificaciones"],
  ["GET", /^\/api\/admin\/solicitudes$/, "listarSolicitudesDeComplejos"],
  ["GET", /^\/api\/admin\/solicitudes\/(?<id>[^/]+)$/, "verSolicitudDeComplejo"],
  ["POST", /^\/api\/admin\/solicitudes\/(?<id>[^/]+)\/decision$/, "decidirSolicitudDeComplejo"]
];

/** Reemplaza fetch en las pruebas para que cada pedido vaya a POST /api con su acción. */
function usarApiUnica() {
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = (direccion, opciones = {}) => {
    const url = new URL(String(direccion));
    const metodo = (opciones.method || "GET").toUpperCase();
    const traduccion = TRADUCCIONES.find(([verbo, patron]) => verbo === metodo && patron.test(url.pathname));
    if (!traduccion) return fetchOriginal(direccion, opciones);

    const [, patron, accion] = traduccion;
    const parametros = Object.fromEntries(
      Object.entries(patron.exec(url.pathname).groups || {}).map(([clave, valor]) => [clave, decodeURIComponent(valor)])
    );
    const cuerpo = typeof opciones.body === "string" ? JSON.parse(opciones.body) : {};
    const datos = { ...cuerpo, ...Object.fromEntries(url.searchParams), ...parametros };
    const headers = new Headers(opciones.headers);
    headers.set("Content-Type", "application/json");
    return fetchOriginal(`${url.origin}/api`, {
      ...opciones,
      method: "POST",
      headers,
      body: JSON.stringify({ accion, datos })
    });
  };
}

module.exports = { usarApiUnica };
