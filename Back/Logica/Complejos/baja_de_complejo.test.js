const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Eliminar registro (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-eliminar-registro-"));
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

test("Eliminar registro: pide la contraseña, borra las canchas y la cuenta ya no entra", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const correo = (await cliente.llamar("verSesion", {}, dueno)).json.usuario.correo;
  assert.equal((await cliente.llamar("eliminarRegistroDeComplejo", { password: "otra-clave" }, dueno)).status, 400);
  const respuesta = await cliente.llamar("eliminarRegistroDeComplejo", { password: "clave12345", motivo: "Cerramos" }, dueno);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.equal((await cliente.llamar("verCancha", { id: cancha.id })).status, 404);
  const login = await cliente.llamar("iniciarSesion", { correo, password: "clave12345" });
  assert.equal(login.status, 403, JSON.stringify(login.json));
  assert.equal((await cliente.llamar("verSesion", {}, encargado)).json.usuario, null);
});

test("Eliminar registro: no se puede con reservas activas", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha);
  await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  const respuesta = await cliente.llamar("eliminarRegistroDeComplejo", { password: "clave12345" }, dueno);
  assert.equal(respuesta.status, 409);
  assert.match(respuesta.json.error, /reserva activa/);
});

test("Eliminar registro: no se puede con comisiones sin pagar", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha);
  const id = await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  db.prepare("UPDATE reservas SET fecha = ? WHERE id = ?").run(cliente.fechaDelMesPasado(), id); // ya se jugó el mes pasado
  const respuesta = await cliente.llamar("eliminarRegistroDeComplejo", { password: "clave12345" }, dueno);
  assert.equal(respuesta.status, 409);
  assert.match(respuesta.json.error, /comisión sin pagar/);
});
