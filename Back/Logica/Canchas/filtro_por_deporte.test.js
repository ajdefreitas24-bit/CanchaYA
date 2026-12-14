const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const { after, before, test } = require("node:test");

// Filtrar por deporte (Sprint 2): pruebas con una base temporal, todo por POST /api.
const directorioTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "canchaya-filtrar-deporte-"));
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

test("Filtrar por deporte: deja solo las canchas del deporte, con o sin zona", async () => {
  const dueno = await cliente.complejoAprobado(["futbol", "tenis"]);
  await cliente.cancha(dueno, { deporteId: "futbol", ubicacion: "Chacao" });
  await cliente.cancha(dueno, { deporteId: "tenis", ubicacion: "Chacao" });
  await cliente.cancha(dueno, { deporteId: "tenis", ubicacion: "Baruta" });
  const tenis = (await cliente.llamar("filtrarCanchasPorDeporte", { deporte: "tenis" })).json.canchas;
  assert.equal(tenis.length, 2);
  assert.ok(tenis.every((cancha) => cancha.deporteId === "tenis"));
  const tenisChacao = (await cliente.llamar("filtrarCanchasPorDeporte", { deporte: "tenis", zona: "Chacao" })).json.canchas;
  assert.equal(tenisChacao.length, 1);
  assert.equal((await cliente.llamar("filtrarCanchasPorDeporte", { deporte: "beisbol", zona: "Chacao" })).json.canchas.length, 0);
});

test("Filtrar por deporte: rechaza deportes y zonas que no existen", async () => {
  assert.equal((await cliente.llamar("filtrarCanchasPorDeporte", { deporte: "voleibol" })).status, 400);
  assert.equal((await cliente.llamar("filtrarCanchasPorDeporte", { deporte: "futbol", zona: "Maracaibo" })).status, 400);
});
