/**
 * Datos de demostración para la defensa del Sprint 2 (npm run demo).
 * Arranca el servidor en un puerto libre y, usando la MISMA API única (POST /api) que usa el
 * navegador, crea cuentas, canchas, horarios y reservas para mostrar las 26 historias.
 * También mueve dos reservas al mes pasado para que haya comisiones que cobrar.
 * Si la cuenta del dueño de demostración ya existe, no hace nada.
 *
 * Cuentas (contraseña de todas: demo12345, admin: admin@canchaya.com / admin12345):
 *   dueno@canchaya.com      Dueño del complejo «Complejo Deportivo Chacao» (aprobado)
 *   encargado@canchaya.com  Encargado de ese complejo
 *   jugador@canchaya.com    Jugador
 *   pendiente@canchaya.com  Complejo con la solicitud pendiente
 *   rechazado@canchaya.com  Complejo con la solicitud rechazada
 */
const { once } = require("node:events");
const app = require("../../Logica/Pantalla_principal");
const db = require("../Reservas/conexion");
const { ClienteDePrueba } = require("../../API/cliente_de_prueba");

class DatosDeDemostracion {
  constructor(cliente) {
    this.cliente = cliente;     // habla con la API
    this.clave = "demo12345";   // contraseña de las cuentas de demostración
  }

  yaExisten() {
    return Boolean(db.prepare("SELECT 1 FROM usuarios WHERE correo = 'dueno@canchaya.com'").get());
  }

  async complejo(correo, nombreComplejo, rif, zona, deportes) {
    const respuesta = await this.cliente.llamar("registrarComplejo", {
      nombre: "María González", cedula: "V-12345678", telefono: "0412-5551234", correo, password: this.clave,
      nombreComplejo, rif, direccion: `Av. principal de ${zona}`, zona, deportes
    });
    if (respuesta.status !== 201) throw new Error(JSON.stringify(respuesta.json));
    return db.prepare("SELECT id FROM usuarios WHERE correo = ?").get(correo).id;
  }

  async decidir(id, estado, motivo) {
    const admin = await this.cliente.iniciarSesion("admin@canchaya.com", "admin12345");
    await this.cliente.llamar("decidirSolicitudDeComplejo", { id, estado, motivo }, admin);
  }

  async crear() {
    const c = this.cliente;
    // Complejos: uno aprobado, uno pendiente y uno rechazado.
    const complejoId = await this.complejo("dueno@canchaya.com", "Complejo Deportivo Chacao", "J-40000001-1", "Chacao", ["futbol", "padel", "tenis"]);
    await this.decidir(complejoId, "Aprobado");
    await this.complejo("pendiente@canchaya.com", "Canchas El Paraíso", "J-40000002-2", "El Paraíso", ["basket"]);
    const rechazado = await this.complejo("rechazado@canchaya.com", "Béisbol Catia", "J-40000003-3", "Catia", ["beisbol"]);
    await this.decidir(rechazado, "Rechazado", "El RIF no coincide con el documento enviado.");
    const dueno = await c.iniciarSesion("dueno@canchaya.com", this.clave);

    // Encargado y jugador.
    await c.llamar("registrarEncargado", { nombre: "Luis Ramírez", correo: "encargado@canchaya.com", password: this.clave }, dueno);
    const encargado = await c.iniciarSesion("encargado@canchaya.com", this.clave);
    await c.llamar("registrarUsuario", { nombre: "Carlos Pérez", correo: "jugador@canchaya.com", password: this.clave });
    const jugador = await c.iniciarSesion("jugador@canchaya.com", this.clave);

    // Canchas y horarios de los próximos 7 días.
    const futbol = await c.cancha(dueno, { nombre: "Fútbol 5 techada", deporteId: "futbol", precioPorHora: 30, capacidad: 10 });
    const padel = await c.cancha(dueno, { nombre: "Pádel 1", deporteId: "padel", precioPorHora: 20, capacidad: 4 });
    await c.cancha(dueno, { nombre: "Tenis arcilla", deporteId: "tenis", precioPorHora: 25, capacidad: 4 });
    for (let dia = 1; dia <= 7; dia += 1) {
      await c.horario(encargado, futbol.id, c.fechaMas(dia), "16:00", "22:00");
      await c.horario(encargado, padel.id, c.fechaMas(dia), "08:00", "12:00");
    }

    // Reservas confirmadas: dos para los próximos días y dos que pasan al mes pasado (comisión por cobrar).
    await c.reservaConfirmada(jugador, dueno, futbol.id, c.fechaMas(2), ["18:00", "19:00"]);
    await c.reservaConfirmada(jugador, dueno, padel.id, c.fechaMas(3), ["09:00"]);
    const pasadaA = await c.reservaConfirmada(jugador, dueno, futbol.id, c.fechaMas(4), ["20:00"]);
    const pasadaB = await c.reservaConfirmada(jugador, dueno, padel.id, c.fechaMas(4), ["10:00", "11:00"]);
    const mover = db.prepare("UPDATE reservas SET fecha = ? WHERE id = ?");
    const liberar = db.prepare("DELETE FROM horarios_bloqueados WHERE reserva_id = ?");
    for (const id of [pasadaA, pasadaB]) {
      mover.run(c.fechaDelMesPasado(), id);
      liberar.run(id);
    }
  }
}

(async () => {
  const servidor = app.listen(0);
  await once(servidor, "listening");
  const datos = new DatosDeDemostracion(new ClienteDePrueba(`http://127.0.0.1:${servidor.address().port}`));
  try {
    if (datos.yaExisten()) {
      console.log("Los datos de demostración ya existen. Para empezar de cero, borra Back/Datos/Reservas/canchaya.sqlite.");
    } else {
      await datos.crear();
      console.log("Listo: datos de demostración creados. Ahora ejecuta npm start.");
    }
  } finally {
    servidor.close();
  }
})().catch((error) => {
  console.error("No se pudieron crear los datos de demostración:", error.message);
  process.exitCode = 1;
});
