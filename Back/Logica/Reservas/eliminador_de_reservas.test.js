const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Eliminar reserva (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-eliminar-reserva-"));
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

test("Eliminar reserva: libera las horas, el jugador ve el motivo y no se puede cancelar después", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const encargado = await cliente.encargado(dueno);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "18:00", "20:00");
  const jugador = await cliente.jugador();
  const id = await cliente.reservaConfirmada(jugador, dueno, cancha.id, fecha, ["18:00"]);

  assert.equal((await cliente.llamar("eliminarReserva", { id, motivo: "" }, encargado)).status, 400);
  const respuesta = await cliente.llamar("eliminarReserva", { id, motivo: "Cancha inundada" }, encargado);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));

  assert.equal((await cliente.llamar("listarReservasRecibidas", {}, encargado)).json.reservas.length, 0);
  const delJugador = (await cliente.llamar("listarReservasDelJugador", {}, jugador)).json;
  assert.equal(delJugador.reservaciones.length, 0);
  assert.equal(delJugador.eliminadas[0].motivo, "Cancha inundada");
  const libres = (await cliente.llamar("verHorariosDisponibles", { id: cancha.id, fecha })).json.horarios;
  assert.ok(libres.some((hora) => hora.inicio === "18:00" && !hora.bloqueado));
  assert.equal((await cliente.llamar("cancelarReserva", { id }, jugador)).status, 409);
  assert.equal((await cliente.llamar("eliminarReserva", { id, motivo: "Otra vez" }, encargado)).status, 404);
});

test("Eliminar reserva: no se elimina la reserva de otro complejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno);
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha, "18:00", "20:00");
  const id = await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  const otro = await cliente.encargado(await cliente.complejoAprobado(["futbol"]));
  assert.equal((await cliente.llamar("eliminarReserva", { id, motivo: "No es mía" }, otro)).status, 404);
  // Según el backlog es historia del encargado: el dueño no puede.
  assert.equal((await cliente.llamar("eliminarReserva", { id, motivo: "Soy el dueño" }, dueno)).status, 403);
});
