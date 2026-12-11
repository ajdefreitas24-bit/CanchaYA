const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Eliminar solicitudes (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-eliminar-solicitudes-"));
process.env.CANCHAYA_DB_PATH = path.join(directorioTemporal, "prueba.sqlite");

const app = require("../Pantalla_principal");
const db = require("../../Datos/Reservas/conexion");
const { ClienteDePrueba } = require("../../API/cliente_de_prueba");

let server;
let cliente;

before(async () => {
  server = app.listen(0);
  await once(server, "listening");
  cliente = new ClienteDePrueba(`http://127.0.0.1:${server.address().port}`);
});

after(async () => {
  server.close();
  await once(server, "close");
  db.close();
  fs.rmSync(directorioTemporal, { recursive: true, force: true });
});

async function solicitud(correo, rif) {
  await cliente.llamar("registrarComplejo", {
    nombre: "Dueño", cedula: "V-1234567", telefono: "0412-1234567", correo, password: "clave12345",
    nombreComplejo: `Complejo ${rif}`, rif, direccion: "Calle 1", zona: "Chacao", deportes: ["futbol"]
  });
  return db.prepare("SELECT id FROM usuarios WHERE correo = ?").get(correo).id;
}

test("Eliminar solicitudes: borra una pendiente o rechazada y libera el correo y el RIF", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const pendiente = await solicitud("borrar1@example.com", "J-30000001-1");
  const rechazada = await solicitud("borrar2@example.com", "J-30000002-2");
  await cliente.llamar("decidirSolicitudDeComplejo", { id: rechazada, estado: "Rechazado", motivo: "Datos falsos" }, admin);
  assert.equal((await cliente.llamar("eliminarSolicitudDeComplejo", { id: pendiente }, admin)).status, 200);
  assert.equal((await cliente.llamar("eliminarSolicitudDeComplejo", { id: rechazada }, admin)).status, 200);
  const lista = (await cliente.llamar("listarSolicitudesDeComplejos", {}, admin)).json.solicitudes;
  assert.ok(!lista.some((item) => [pendiente, rechazada].includes(item.id)));
  // El mismo correo y RIF se pueden volver a usar.
  assert.ok(await solicitud("borrar1@example.com", "J-30000001-1"));
});

test("Eliminar solicitudes: no se borra una aprobada y solo el administrador puede", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const id = (await cliente.llamar("verSesion", {}, dueno)).json.usuario.id;
  assert.equal((await cliente.llamar("eliminarSolicitudDeComplejo", { id }, admin)).status, 409);
  assert.equal((await cliente.llamar("eliminarSolicitudDeComplejo", { id }, dueno)).status, 403);
  assert.equal((await cliente.llamar("eliminarSolicitudDeComplejo", { id: "no-existe" }, admin)).status, 404);
});
