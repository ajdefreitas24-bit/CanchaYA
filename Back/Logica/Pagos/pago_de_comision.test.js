const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Pagar comisión (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-pagar-comision-"));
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

test("Pagar comisión: registra la referencia y la deja en revisión", async () => {
  const dueno = await complejoConComisionDelMesPasado();
  const [comision] = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pendientes;
  const respuesta = await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "00123456", referencia: ClienteDePrueba.FOTO }, dueno);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.equal(respuesta.json.comision.estado, "En revisión");
  const resumen = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json;
  assert.equal(resumen.pendientes.length, 0);
  assert.equal(resumen.enRevision.length, 1);
  // No se puede pagar dos veces.
  assert.equal((await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "00123456", referencia: ClienteDePrueba.FOTO }, dueno)).status, 409);
});

test("Pagar comisión: valida la referencia y no deja pagar la de otro complejo", async () => {
  const dueno = await complejoConComisionDelMesPasado();
  const [comision] = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pendientes;
  const mala = await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "abc", referencia: "no-es-imagen" }, dueno);
  assert.equal(mala.status, 400);
  assert.deepEqual(Object.keys(mala.json.errores).sort(), ["referencia", "referenciaNumero"]);
  const otro = await cliente.complejoAprobado(["futbol"]);
  assert.equal((await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "123456", referencia: ClienteDePrueba.FOTO }, otro)).status, 404);
});
