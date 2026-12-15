const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Consultar estado de solicitud (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-estado-solicitud-"));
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

const datos = {
  nombre: "Dueño", cedula: "V-1234567", telefono: "0412-1234567", correo: "estado@example.com", password: "clave12345",
  nombreComplejo: "Complejo Estado", rif: "J-12121212-1", direccion: "Calle 1", zona: "Chacao", deportes: ["futbol"]
};

test("Consultar estado de solicitud: pendiente, luego rechazada con su motivo", async () => {
  assert.equal((await cliente.llamar("registrarComplejo", datos)).status, 201);
  const pendiente = await cliente.llamar("consultarEstadoDeSolicitud", { correo: datos.correo, password: datos.password });
  assert.equal(pendiente.status, 200, JSON.stringify(pendiente.json));
  assert.equal(pendiente.json.solicitud.estado, "Pendiente de aprobación");
  assert.equal(pendiente.json.solicitud.rif, "J-12121212-1");

  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const id = db.prepare("SELECT id FROM usuarios WHERE correo = ?").get(datos.correo).id;
  await cliente.llamar("decidirSolicitudDeComplejo", { id, estado: "Rechazado", motivo: "El RIF no coincide" }, admin);
  const rechazada = (await cliente.llamar("consultarEstadoDeSolicitud", { correo: datos.correo, password: datos.password })).json.solicitud;
  assert.equal(rechazada.estado, "Rechazado");
  assert.equal(rechazada.motivoRechazo, "El RIF no coincide");
  assert.ok(rechazada.revisadoEn);
});

test("Consultar estado de solicitud: la contraseña debe ser correcta y la cuenta debe ser de complejo", async () => {
  assert.equal((await cliente.llamar("consultarEstadoDeSolicitud", { correo: datos.correo, password: "mala-clave" })).status, 400);
  await cliente.llamar("registrarUsuario", { nombre: "Jugador", correo: "jugador-estado@example.com", password: "clave12345" });
  assert.equal((await cliente.llamar("consultarEstadoDeSolicitud", { correo: "jugador-estado@example.com", password: "clave12345" })).status, 404);
});
