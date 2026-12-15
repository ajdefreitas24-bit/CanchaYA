const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Pruebas de «Modificar cancha» (Sprint 2) con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-modificar-cancha-"));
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

const datosCancha = { deporteId: "futbol", nombre: "Cancha 1", ubicacion: "Chacao", capacidad: 10, precioPorHora: 20 };

async function canchaNueva(token, datos = {}) {
  const respuesta = await cliente.llamar("agregarCancha", { ...datosCancha, ...datos, foto: ClienteDePrueba.FOTO }, token);
  assert.equal(respuesta.status, 201, JSON.stringify(respuesta.json));
  return respuesta.json.cancha;
}

test("Modificar cancha: cambia los datos y conserva la foto si no se envía otra", async () => {
  const dueno = await cliente.complejoAprobado(["futbol", "padel"]);
  const cancha = await canchaNueva(dueno);
  const respuesta = await cliente.llamar("modificarCancha", {
    id: cancha.id, deporteId: "padel", nombre: "Pádel techada", ubicacion: "Chacao", capacidad: 4, precioPorHora: 30
  }, dueno);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.equal(respuesta.json.cancha.nombre, "Pádel techada");
  assert.equal(respuesta.json.cancha.deporteId, "padel");
  assert.equal(respuesta.json.cancha.precioPorHora, 30);
  assert.equal(respuesta.json.cancha.fotoUrl, cancha.fotoUrl);
});

test("Modificar cancha: no acepta un nombre repetido ni un deporte que el complejo no ofrece", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  await canchaNueva(dueno, { nombre: "Cancha A" });
  const otra = await canchaNueva(dueno, { nombre: "Cancha B" });
  const base = { id: otra.id, ubicacion: "Chacao", capacidad: 10, precioPorHora: 20 };
  assert.equal((await cliente.llamar("modificarCancha", { ...base, deporteId: "futbol", nombre: "cancha a" }, dueno)).status, 409);
  assert.equal((await cliente.llamar("modificarCancha", { ...base, deporteId: "tenis", nombre: "Cancha B" }, dueno)).status, 400);
  assert.equal((await cliente.llamar("modificarCancha", { ...base, deporteId: "futbol", nombre: "Cancha B", capacidad: 0 }, dueno)).status, 400);
});

test("Modificar cancha: un complejo no puede modificar la cancha de otro y el jugador no tiene permiso", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const ajeno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await canchaNueva(dueno);
  const datos = { ...datosCancha, id: cancha.id, nombre: "Robada" };
  assert.equal((await cliente.llamar("modificarCancha", datos, ajeno)).status, 404);
  assert.equal((await cliente.llamar("modificarCancha", datos, await cliente.jugador())).status, 403);
  assert.equal((await cliente.llamar("modificarCancha", datos)).status, 401);
});

test("Modificar cancha: la reserva ya hecha conserva el precio viejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const cancha = await canchaNueva(dueno, { precioPorHora: 20 });
  const fecha = cliente.fechaMas(2);
  const horario = await cliente.llamar("agregarHorario", { canchaId: cancha.id, fecha, horaInicio: "18:00", horaFin: "19:00" }, dueno);
  assert.equal(horario.status, 201, JSON.stringify(horario.json));

  const jugador = await cliente.jugador();
  const bloqueo = await cliente.llamar("bloquearHorarios", { canchaId: cancha.id, fecha, horarios: ["18:00"] }, jugador);
  assert.equal(bloqueo.status, 201, JSON.stringify(bloqueo.json));

  const cambio = await cliente.llamar("modificarCancha", { ...datosCancha, id: cancha.id, precioPorHora: 35 }, dueno);
  assert.equal(cambio.status, 200);
  assert.equal(cambio.json.cancha.precioPorHora, 35);

  const reserva = await cliente.llamar("verReserva", { id: bloqueo.json.reservaId }, jugador);
  assert.equal(reserva.json.cancha.precioPorHora, 20);
});
