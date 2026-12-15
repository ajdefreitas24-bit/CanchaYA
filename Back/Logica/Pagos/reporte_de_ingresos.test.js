const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Generar reporte de ingresos (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-reporte-"));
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

test("Generar reporte de ingresos: separa lo cobrado de lo que falta por cobrar", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  const primero = await complejoConComisionDelMesPasado(40);
  await complejoConComisionDelMesPasado(100);
  const [comision] = (await cliente.llamar("consultarPagosPendientes", {}, primero)).json.pendientes;
  await cliente.llamar("modificarPago", { id: comision.id, estado: "Pagada", nota: "Pagó en efectivo" }, admin);

  const mes = cliente.fechaDelMesPasado().slice(0, 7);
  const reporte = (await cliente.llamar("generarReporteDeIngresos", { desde: mes, hasta: mes }, admin)).json;
  assert.equal(reporte.totales.reservas, 2);
  assert.equal(reporte.totales.ventasUsd, 140);
  assert.equal(reporte.totales.cobradoUsd, 4);
  assert.equal(reporte.totales.porCobrarUsd, 10);
  assert.equal(reporte.porMes.length, 1);
  assert.equal(reporte.porComplejo.length, 2);
});

test("Generar reporte de ingresos: valida el rango de meses", async () => {
  const admin = await cliente.iniciarSesion("admin@canchaya.com", "admin12345");
  assert.equal((await cliente.llamar("generarReporteDeIngresos", { desde: "2026-13", hasta: "2026-12" }, admin)).status, 400);
  assert.equal((await cliente.llamar("generarReporteDeIngresos", { desde: "2026-12", hasta: "2026-01" }, admin)).status, 400);
  const vacio = (await cliente.llamar("generarReporteDeIngresos", { desde: "2020-01", hasta: "2020-12" }, admin)).json;
  assert.equal(vacio.totales.cobradoUsd, 0);
});
