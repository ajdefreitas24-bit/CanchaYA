const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Ver detalles del complejo (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-ficha-complejo-"));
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

test("Ver detalles del complejo: muestra datos, deportes y canchas", async () => {
  const dueno = await cliente.complejoAprobado(["futbol", "padel"]);
  const cancha = await cliente.cancha(dueno, { nombre: "Fútbol 5 techada" });
  const respuesta = await cliente.llamar("verDetallesDelComplejo", { id: cancha.complejoId });
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  const ficha = respuesta.json.complejo;
  assert.equal(ficha.zona, "Chacao, Caracas");
  assert.equal(ficha.telefono, "0412-1234567");
  assert.deepEqual(ficha.deportes.map((deporte) => deporte.id), ["futbol", "padel"]);
  assert.deepEqual(ficha.canchas.map((item) => item.nombre), ["Fútbol 5 techada"]);
});

test("Ver detalles del complejo: no muestra complejos inexistentes ni sin aprobar", async () => {
  assert.equal((await cliente.llamar("verDetallesDelComplejo", { id: "no-existe" })).status, 404);
  await cliente.llamar("registrarComplejo", {
    nombre: "Dueño", cedula: "V-7654321", telefono: "0412-7654321", correo: "pendiente@example.com", password: "clave12345",
    nombreComplejo: "Complejo Pendiente", rif: "J-99999999-9", direccion: "Calle 2", zona: "Chacao", deportes: ["futbol"]
  });
  const id = db.prepare("SELECT id FROM usuarios WHERE correo = 'pendiente@example.com'").get().id;
  assert.equal((await cliente.llamar("verDetallesDelComplejo", { id })).status, 404);
});
