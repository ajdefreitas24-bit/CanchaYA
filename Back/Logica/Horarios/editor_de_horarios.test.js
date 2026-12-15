const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Modificar horario (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-modificar-horario-"));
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

test("Modificar horario: el encargado cambia las horas de un horario", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const horario = await cliente.horario(encargado, cancha.id, cliente.fechaMas(2), "18:00", "20:00");
  const respuesta = await cliente.llamar("modificarHorario", { id: horario.id, fecha: cliente.fechaMas(3), horaInicio: "08:00", horaFin: "10:00" }, encargado);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.equal(respuesta.json.horario.horaInicio, "08:00");
  assert.equal(respuesta.json.horario.fecha, cliente.fechaMas(3));
});

test("Modificar horario: valida los datos y no deja que choque con otro horario", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "08:00", "10:00");
  const segundo = await cliente.horario(dueno, cancha.id, fecha, "18:00", "20:00");
  const choque = await cliente.llamar("modificarHorario", { id: segundo.id, fecha, horaInicio: "09:00", horaFin: "11:00" }, encargado);
  assert.equal(choque.status, 409);
  const invalido = await cliente.llamar("modificarHorario", { id: segundo.id, fecha, horaInicio: "20:00", horaFin: "19:00" }, encargado);
  assert.equal(invalido.status, 400);
  assert.ok(invalido.json.errores.horaFin);
  // Se puede «achicar» el mismo horario sin chocar consigo mismo.
  assert.equal((await cliente.llamar("modificarHorario", { id: segundo.id, fecha, horaInicio: "18:00", horaFin: "19:00" }, encargado)).status, 200);
});

test("Modificar horario: no se cambia un horario con reservas activas ni el de otro complejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  const horario = await cliente.horario(dueno, cancha.id, fecha, "18:00", "20:00");
  await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["19:00"]);
  // Según el backlog es historia del encargado: el dueño no puede.
  assert.equal((await cliente.llamar("modificarHorario", { id: horario.id, fecha, horaInicio: "08:00", horaFin: "10:00" }, dueno)).status, 403);
  const respuesta = await cliente.llamar("modificarHorario", { id: horario.id, fecha, horaInicio: "08:00", horaFin: "10:00" }, encargado);
  assert.equal(respuesta.status, 409);
  assert.match(respuesta.json.error, /reserva activa/);
  const ajeno = await cliente.encargado(await cliente.complejoAprobado(["futbol"]));
  assert.equal((await cliente.llamar("modificarHorario", { id: horario.id, fecha, horaInicio: "08:00", horaFin: "10:00" }, ajeno)).status, 404);
});
