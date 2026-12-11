const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Ver pagos pendientes (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-ver-pagos-"));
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

test("Ver pagos pendientes: el administrador ve las comisiones de todos los complejos", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const primero = await complejoConComisionDelMesPasado(40);
  await complejoConComisionDelMesPasado(100);
  const [comision] = (await cliente.llamar("consultarPagosPendientes", {}, primero)).json.pendientes;
  await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "555555", referencia: ClienteDePrueba.FOTO }, primero);

  const resumen = (await cliente.llamar("verPagosPendientes", {}, admin)).json;
  assert.equal(resumen.enRevision.length, 1);
  assert.equal(resumen.pendientes.length, 1);
  assert.equal(resumen.totalEnRevisionUsd, 4);
  assert.equal(resumen.totalPendienteUsd, 10);
  assert.equal(resumen.complejosConDeuda, 2);
  assert.equal(resumen.enRevision[0].referenciaNumero, "555555");
  assert.equal((await cliente.llamar("verPagosPendientes", {}, primero)).status, 403);
});
