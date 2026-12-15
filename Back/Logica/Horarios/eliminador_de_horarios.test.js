const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Eliminar horario (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-eliminar-horario-"));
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

test("Eliminar horario: el encargado borra un horario sin reservas", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  const horario = await cliente.horario(encargado, cancha.id, fecha);
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, encargado)).status, 200);
  assert.equal((await cliente.llamar("listarHorariosDelComplejo", {}, encargado)).json.horarios.length, 0);
  // Los jugadores ya no ven esas horas.
  assert.equal((await cliente.llamar("verHorariosDisponibles", { id: cancha.id, fecha })).json.horarios.length, 0);
});

test("Eliminar horario: no se borra si tiene una reserva activa; sí cuando la cancelan", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  const horario = await cliente.horario(dueno, cancha.id, fecha);
  const jugador = await cliente.jugador();
  const reserva = await cliente.reservaConfirmada(jugador, dueno, cancha.id, fecha, ["18:00"]);
  // Según el backlog es historia del encargado: el dueño no puede.
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, dueno)).status, 403);
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, encargado)).status, 409);
  assert.equal((await cliente.llamar("cancelarReserva", { id: reserva }, jugador)).status, 200);
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, encargado)).status, 200);
});

test("Eliminar horario: no se borra el horario de otro complejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno);
  const horario = await cliente.horario(dueno, cancha.id, cliente.fechaMas(2));
  const otro = await cliente.encargado(await cliente.complejoAprobado(["futbol"]));
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, otro)).status, 404);
  assert.equal((await cliente.llamar("eliminarHorario", { id: horario.id }, await cliente.jugador())).status, 403);
});
