const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Base común: cuenta del encargado (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-encargados-"));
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

test("el dueño registra un encargado y el encargado entra con su propia cuenta", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const respuesta = await cliente.llamar("registrarEncargado", { nombre: "Luis Gómez", correo: "luis@example.com", password: "clave12345" }, dueno);
  assert.equal(respuesta.status, 201, JSON.stringify(respuesta.json));
  const token = await cliente.iniciarSesion("luis@example.com", "clave12345");
  assert.ok(token);
  assert.equal((await cliente.llamar("verSesion", {}, token)).json.usuario.tipo, "encargado");
  assert.equal((await cliente.llamar("listarEncargados", {}, dueno)).json.encargados.length, 1);
});

test("el encargado agrega horarios a las canchas de SU complejo, pero no puede crear canchas", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  await cliente.horario(encargado, cancha.id, cliente.fechaMas(2));
  const horarios = (await cliente.llamar("listarHorariosDelComplejo", {}, encargado)).json.horarios;
  assert.equal(horarios.length, 1);
  assert.equal((await cliente.llamar("agregarCancha", { nombre: "X" }, encargado)).status, 403);
  // Un encargado de otro complejo no ve esa cancha.
  const otro = await cliente.encargado(await cliente.complejoAprobado(["futbol"]));
  assert.equal((await cliente.llamar("listarHorariosDelComplejo", {}, otro)).json.canchas.length, 0);
});

test("no se repite el correo y los datos se validan", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const datos = { nombre: "Ana", correo: "ana-encargada@example.com", password: "clave12345" };
  assert.equal((await cliente.llamar("registrarEncargado", datos, dueno)).status, 201);
  assert.equal((await cliente.llamar("registrarEncargado", datos, dueno)).status, 409);
  const malo = await cliente.llamar("registrarEncargado", { nombre: "A", correo: "no-es-correo", password: "123" }, dueno);
  assert.equal(malo.status, 400);
  assert.deepEqual(Object.keys(malo.json.errores).sort(), ["correo", "nombre", "password"]);
  assert.equal((await cliente.llamar("registrarEncargado", datos, await cliente.jugador())).status, 403);
});
