const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Consultar pagos pendientes (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-pagos-pendientes-"));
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

/** Complejo con una reserva confirmada de $precio (1 hora) jugada el mes pasado. Devuelve el token del dueño. */
async function complejoConComisionDelMesPasado(precio = 40) {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno, { precioPorHora: precio });
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha);
  const id = await cliente.reservaConfirmada(await cliente.jugador(), dueno, cancha.id, fecha, ["18:00"]);
  db.prepare("UPDATE reservas SET fecha = ? WHERE id = ?").run(cliente.fechaDelMesPasado(), id);
  return dueno;
}

test("Consultar pagos pendientes: calcula solo el 10 % del mes terminado y muestra el mes en curso", async () => {
  const dueno = await complejoConComisionDelMesPasado(40);
  const resumen = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json;
  assert.equal(resumen.porcentaje, 10);
  assert.equal(resumen.pendientes.length, 1);
  assert.equal(resumen.pendientes[0].totalReservasUsd, 40);
  assert.equal(resumen.pendientes[0].montoUsd, 4);
  assert.equal(resumen.totalPendienteUsd, 4);
  assert.equal(resumen.mesEnCurso.montoUsd, 0);
  // Volver a consultar no duplica la comisión.
  assert.equal((await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pendientes.length, 1);
});

test("Consultar pagos pendientes: las reservas canceladas no cuentan y cada complejo ve solo lo suyo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await cliente.cancha(dueno, { precioPorHora: 50 });
  const fecha = cliente.fechaMas(2);
  await cliente.horario(dueno, cancha.id, fecha);
  const jugador = await cliente.jugador();
  const id = await cliente.reservaConfirmada(jugador, dueno, cancha.id, fecha, ["18:00"]);
  assert.equal((await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.mesEnCurso.montoUsd, 5);
  await cliente.llamar("cancelarReserva", { id }, jugador);
  assert.equal((await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.mesEnCurso.montoUsd, 0);
  assert.equal((await cliente.llamar("consultarPagosPendientes", {}, await cliente.jugador())).status, 403);
});
