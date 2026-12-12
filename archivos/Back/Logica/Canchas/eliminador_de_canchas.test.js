const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Pruebas de «Eliminar cancha» (Sprint 2) con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-eliminar-cancha-"));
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

async function canchaConHorario(token, nombre) {
  const cancha = (await cliente.llamar("agregarCancha", {
    deporteId: "futbol", nombre, ubicacion: "Chacao", capacidad: 10, precioPorHora: 20, foto: ClienteDePrueba.FOTO
  }, token)).json.cancha;
  const fecha = cliente.fechaMas(3);
  const horario = await cliente.llamar("agregarHorario", { canchaId: cancha.id, fecha, horaInicio: "18:00", horaFin: "19:00" }, token);
  assert.equal(horario.status, 201, JSON.stringify(horario.json));
  return { cancha, fecha };
}

test("Eliminar cancha: borra la cancha y sus horarios", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const { cancha } = await canchaConHorario(dueno, "Cancha para borrar");
  const respuesta = await cliente.llamar("eliminarCancha", { id: cancha.id }, dueno);
  assert.equal(respuesta.status, 200, JSON.stringify(respuesta.json));
  assert.deepEqual((await cliente.llamar("listarCanchasDelComplejo", {}, dueno)).json.canchas, []);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM horarios WHERE cancha_id = ?").get(cancha.id).n, 0);
  assert.equal((await cliente.llamar("verCancha", { id: cancha.id })).status, 404);
});

test("Eliminar cancha: no se puede borrar la de otro complejo ni sin ser complejo", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const ajeno = await cliente.complejoAprobado(["futbol"]);
  const { cancha } = await canchaConHorario(dueno, "Cancha protegida");
  assert.equal((await cliente.llamar("eliminarCancha", { id: cancha.id }, ajeno)).status, 404);
  assert.equal((await cliente.llamar("eliminarCancha", { id: cancha.id }, await cliente.jugador())).status, 403);
  assert.equal((await cliente.llamar("listarCanchasDelComplejo", {}, dueno)).json.canchas.length, 1);
});

test("Eliminar cancha: con una reserva activa no se borra; si la reserva se libera, sí", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const { cancha, fecha } = await canchaConHorario(dueno, "Cancha reservada");
  const jugador = await cliente.jugador();
  const bloqueo = await cliente.llamar("bloquearHorarios", { canchaId: cancha.id, fecha, horarios: ["18:00"] }, jugador);
  assert.equal(bloqueo.status, 201, JSON.stringify(bloqueo.json));

  const intento = await cliente.llamar("eliminarCancha", { id: cancha.id }, dueno);
  assert.equal(intento.status, 409);
  assert.match(intento.json.error, /1 reserva activa/);

  // El jugador suelta las horas: ya no hay reservas activas y se puede eliminar.
  assert.equal((await cliente.llamar("liberarReserva", { id: bloqueo.json.reservaId }, jugador)).status, 204);
  assert.equal((await cliente.llamar("eliminarCancha", { id: cancha.id }, dueno)).status, 200);
});

test("Eliminar cancha: una reserva vieja conserva los datos de la cancha", async () => {
  const dueno = await cliente.complejoAprobado(["futbol"]);
  const { cancha } = await canchaConHorario(dueno, "Cancha con historia");
  // Reserva de hace 10 días, ya confirmada (historial del complejo).
  const reservaId = "reserva-vieja-1";
  const jugador = await cliente.jugador();
  const jugadorId = (await cliente.llamar("verSesion", {}, jugador)).json.usuario.id;
  const complejoId = (await cliente.llamar("verSesion", {}, dueno)).json.usuario.id;
  db.prepare(`
    INSERT INTO reservas (id, cancha_id, cancha_json, fecha, horarios_json, estado, jugador_id, complejo_id)
    VALUES (?, ?, ?, ?, '["18:00"]', 'confirmacion_pendiente', ?, ?)
  `).run(reservaId, cancha.id, JSON.stringify(cancha), cliente.fechaMas(-10), jugadorId, complejoId);
  db.prepare("INSERT INTO decisiones_reserva (reserva_id, complejo_id, jugador_id, estado) VALUES (?, ?, ?, 'confirmada')")
    .run(reservaId, complejoId, jugadorId);

  assert.equal((await cliente.llamar("eliminarCancha", { id: cancha.id }, dueno)).status, 200);
  const fila = db.prepare("SELECT cancha_json FROM reservas WHERE id = ?").get(reservaId);
  assert.equal(JSON.parse(fila.cancha_json).nombre, "Cancha con historia");
});
