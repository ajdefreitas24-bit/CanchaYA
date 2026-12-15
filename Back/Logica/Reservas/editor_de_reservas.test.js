const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Modificar reserva (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-modificar-reserva-"));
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

test("Modificar reserva: el encargado mueve una reserva confirmada y el jugador ve el motivo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "18:00", "21:00");
  const jugador = await cliente.jugador();
  const id = await cliente.reservaConfirmada(jugador, dueno, cancha.id, fecha, ["18:00"]);

  const recibidas = (await cliente.llamar("listarReservasRecibidas", {}, encargado)).json.reservas;
  assert.deepEqual(recibidas.map((reserva) => reserva.id), [id]);

  const respuesta = await cliente.llamar("modificarReserva", { id, fecha, horarios: ["20:00"], motivo: "Mantenimiento de luces" }, encargado);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.deepEqual(respuesta.json.reserva.horarios, ["20:00"]);
  const delJugador = (await cliente.llamar("listarReservasDelJugador", {}, jugador)).json.reservaciones[0];
  assert.deepEqual(delJugador.horarios, ["20:00"]);
  assert.equal(delJugador.motivoCambio, "Mantenimiento de luces");
  // La hora vieja quedó libre para otros jugadores.
  const libres = (await cliente.llamar("verHorariosDisponibles", { id: cancha.id, fecha })).json.horarios.map((h) => h.inicio);
  assert.ok(libres.includes("18:00"));
  assert.ok(!libres.includes("20:00"));
});

test("Modificar reserva: exige motivo, la misma cantidad de horas y horas libres", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "18:00", "21:00");
  const id = await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["19:00"]);
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["20:00"], motivo: "" }, encargado)).status, 400);
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["19:00", "20:00"], motivo: "Cambio" }, encargado)).status, 400);
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["19:00"], motivo: "Cambio" }, encargado)).status, 409);
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["10:00"], motivo: "Cambio" }, encargado)).status, 409);
  // Según el backlog es historia del encargado: el dueño no puede.
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["20:00"], motivo: "Cambio" }, dueno)).status, 403);
  assert.equal((await cliente.llamar("listarReservasRecibidas", {}, dueno)).status, 403);
  // La reserva no se movió.
  const reserva = (await cliente.llamar("listarReservasRecibidas", {}, encargado)).json.reservas.find((item) => item.id === id);
  assert.deepEqual(reserva.horarios, ["18:00"]);
});

test("Modificar reserva: no se modifica la reserva de otro complejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "18:00", "20:00");
  const id = await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  const otro = await cliente.encargado(await cliente.complejoAprobado(["futbol"]));
  assert.equal((await cliente.llamar("modificarReserva", { id, fecha, horarios: ["19:00"], motivo: "Cambio" }, otro)).status, 404);
});
