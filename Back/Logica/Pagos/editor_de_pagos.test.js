const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Modificar pagos (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-modificar-pagos-"));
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

async function comisionEnRevision() {
  const dueno = await complejoConComisionDelMesPasado(40);
  const [comision] = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pendientes;
  await cliente.llamar("pagarComision", { id: comision.id, referenciaNumero: "777777", referencia: ClienteDePrueba.FOTO }, dueno);
  return { dueno, id: comision.id };
}

test("Modificar pagos: el administrador marca la comisión como pagada", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const { dueno, id } = await comisionEnRevision();
  const respuesta = await cliente.llamar("modificarPago", { id, estado: "Pagada" }, admin);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.equal(respuesta.json.comision.estado, "Pagada");
  assert.equal((await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pagadas.length, 1);
});

test("Modificar pagos: rechazar la referencia exige nota y la comisión vuelve a Pendiente", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const { dueno, id } = await comisionEnRevision();
  assert.equal((await cliente.llamar("modificarPago", { id, estado: "Pendiente" }, admin)).status, 400);
  const respuesta = await cliente.llamar("modificarPago", { id, estado: "Pendiente", nota: "La referencia no aparece en el banco" }, admin);
  assert.equal(respuesta.status, 200);
  const [pendiente] = (await cliente.llamar("consultarPagosPendientes", {}, dueno)).json.pendientes;
  assert.equal(pendiente.notaAdmin, "La referencia no aparece en el banco");
  assert.equal(pendiente.referenciaNumero, null);
});

test("Modificar pagos: ajustar el monto exige nota", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const { id } = await comisionEnRevision();
  assert.equal((await cliente.llamar("modificarPago", { id, estado: "Pagada", montoUsd: 3 }, admin)).status, 400);
  const respuesta = await cliente.llamar("modificarPago", { id, estado: "Pagada", montoUsd: 3, nota: "Descuento por apertura" }, admin);
  assert.equal(respuesta.status, 200);
  assert.equal(respuesta.json.comision.montoUsd, 3);
  assert.equal((await cliente.llamar("modificarPago", { id: "no-existe", estado: "Pagada" }, admin)).status, 404);
});
