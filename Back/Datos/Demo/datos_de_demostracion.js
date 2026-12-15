/**
 * Datos de demostración para la defensa del Sprint 2 (npm run demo).
 * Arranca el servidor en un puerto libre y, usando la MISMA API única (POST /api) que usa el
 * navegador, crea cuentas, complejos, canchas, horarios y reservas para mostrar las 26 historias.
 * También mueve algunas reservas al mes pasado para que haya comisiones que cobrar.
 * Las canchas están en zonas reales del centro de Caracas y llevan una imagen por deporte (carpeta fotos/).
 * Si la cuenta del dueño de demostración ya existe, no hace nada.
 *
 * Cuentas (contraseña de todas: demo12345; administrador: admin@canchaya.com / admin12345):
 *   dueno@canchaya.com       Dueño del «Complejo Deportivo Montalbán» (aprobado)
 *   encargado@canchaya.com   Encargado del Complejo Deportivo Montalbán
 *   dueno2@canchaya.com      Dueño del «Centro Deportivo San Bernardino» (aprobado)
 *   encargado2@canchaya.com  Encargado del Centro Deportivo San Bernardino
 *   dueno3@canchaya.com      Dueño del «Polideportivo La Candelaria» (aprobado)
 *   jugador@canchaya.com     Jugador (Carlos Pérez), con reservas confirmadas
 *   jugador2@canchaya.com    Jugadora (María Rodríguez), con una reserva esperando confirmación
 *   pendiente@canchaya.com   «Canchas El Paraíso», solicitud pendiente
 *   pendiente2@canchaya.com  «Club Deportivo San José», solicitud pendiente
 *   rechazado@canchaya.com   «Béisbol Catia», solicitud rechazada
 */
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const app = require("../../Logica/Pantalla_principal");
const db = require("../Reservas/conexion");
const { ClienteDePrueba } = require("../../API/cliente_de_prueba");

class DatosDeDemostracion {
  constructor(cliente) {
    this.cliente = cliente;     // habla con la API
    this.clave = "demo12345";   // contraseña de las cuentas de demostración
    this.diasDeHorarios = 10;   // horarios desde hoy hasta dentro de 10 días
  }

  /** Imagen de la cancha según el deporte, en el formato que pide Agregar cancha (data URL). */
  foto(deporteId) {
    const archivo = path.join(__dirname, "fotos", `${deporteId}.jpg`);
    return `data:image/jpeg;base64,${fs.readFileSync(archivo).toString("base64")}`;
  }

  yaExisten() {
    return Boolean(db.prepare("SELECT 1 FROM usuarios WHERE correo = 'dueno@canchaya.com'").get());
  }

  /** Registra un complejo (Registrar complejo) y devuelve el id de la cuenta del dueño. */
  async complejo(correo, persona, telefono, nombreComplejo, rif, zona, direccion, deportes) {
    const respuesta = await this.cliente.llamar("registrarComplejo", {
      nombre: persona, cedula: `V-${rif.slice(2, 10)}`, telefono, correo, password: this.clave,
      nombreComplejo, rif, direccion, zona, deportes
    });
    if (respuesta.status !== 201) throw new Error(JSON.stringify(respuesta.json));
    return db.prepare("SELECT id FROM usuarios WHERE correo = ?").get(correo).id;
  }

  /** El administrador aprueba o rechaza la solicitud (Modificar solicitudes). */
  async decidir(id, estado, motivo) {
    const admin = await this.cliente.iniciarSesion("admin@canchaya.com", "admin12345");
    await this.cliente.llamar("decidirSolicitudDeComplejo", { id, estado, motivo }, admin);
  }

  /** Crea una cancha de ese deporte en esa zona, con su imagen (Agregar cancha). */
  async cancha(token, nombre, deporteId, ubicacion, precioPorHora, capacidad) {
    return this.cliente.cancha(token, { nombre, deporteId, ubicacion, precioPorHora, capacidad, foto: this.foto(deporteId) });
  }

  /** Abre la cancha de hoy en adelante, todos los días, de horaInicio a horaFin (Agregar horario). */
  async horarios(token, cancha, horaInicio, horaFin) {
    for (let dia = 0; dia <= this.diasDeHorarios; dia += 1) {
      await this.cliente.horario(token, cancha.id, this.cliente.fechaMas(dia), horaInicio, horaFin);
    }
  }

  /** Reserva y paga el adelanto, pero el complejo todavía no la confirma (le sale en Notificaciones). */
  async reservaPorConfirmar(tokenJugador, canchaId, fecha, horas) {
    const c = this.cliente;
    const bloqueo = await c.llamar("bloquearHorarios", { canchaId, fecha, horarios: horas }, tokenJugador);
    if (bloqueo.status !== 201) throw new Error(`No se pudo reservar: ${JSON.stringify(bloqueo.json)}`);
    const id = bloqueo.json.reservaId;
    await c.llamar("validarReserva", {
      id, nombre: "María Rodríguez", cedula: "23456789", correo: "jugador2@canchaya.com", telefono: "04241234567", jugadores: 8
    }, tokenJugador);
    await c.llamar("enviarReferenciaPago", { id, imagen: ClienteDePrueba.FOTO, nombreArchivo: "referencia.png" }, tokenJugador);
    return id;
  }

  /** Pasa reservas confirmadas al mes pasado para que el dueño tenga una comisión por pagar. */
  moverAlMesPasado(ids) {
    const mover = db.prepare("UPDATE reservas SET fecha = ? WHERE id = ?");
    const liberar = db.prepare("DELETE FROM horarios_bloqueados WHERE reserva_id = ?");
    for (const id of ids) {
      mover.run(this.cliente.fechaDelMesPasado(), id);
      liberar.run(id);
    }
  }

  async crear() {
    const c = this.cliente;

    // 1. Complejos: tres aprobados, dos pendientes y uno rechazado (todos en zonas del centro de Caracas).
    const montalban = await this.complejo("dueno@canchaya.com", "María González", "0412-5551234",
      "Complejo Deportivo Montalbán", "J-40000001-1", "Montalbán", "Av. Páez, Montalbán", ["futbol", "padel", "tenis", "basket"]);
    await this.decidir(montalban, "Aprobado");
    const sanBernardino = await this.complejo("dueno2@canchaya.com", "Pedro Martínez", "0414-5552345",
      "Centro Deportivo San Bernardino", "J-40000004-4", "San Bernardino", "Av. Panteón, San Bernardino", ["futbol", "beisbol"]);
    await this.decidir(sanBernardino, "Aprobado");
    const candelaria = await this.complejo("dueno3@canchaya.com", "José Hernández", "0416-5553456",
      "Polideportivo La Candelaria", "J-40000005-5", "La Candelaria", "Esquina de Candilito, La Candelaria", ["basket", "padel", "tenis"]);
    await this.decidir(candelaria, "Aprobado");
    await this.complejo("pendiente@canchaya.com", "Ana Torres", "0424-5554567",
      "Canchas El Paraíso", "J-40000002-2", "El Paraíso", "Av. Páez, El Paraíso", ["basket"]);
    await this.complejo("pendiente2@canchaya.com", "Luis Mendoza", "0412-5555678",
      "Club Deportivo San José", "J-40000006-6", "San José", "Av. Fuerzas Armadas, San José", ["futbol", "padel"]);
    const rechazado = await this.complejo("rechazado@canchaya.com", "Carmen Silva", "0414-5556789",
      "Béisbol Catia", "J-40000003-3", "Catia", "Av. Sucre, Catia", ["beisbol"]);
    await this.decidir(rechazado, "Rechazado", "El RIF no coincide con el documento enviado.");

    // 2. Sesiones de los dueños, encargados y jugadores.
    const dueno = await c.iniciarSesion("dueno@canchaya.com", this.clave);
    const dueno2 = await c.iniciarSesion("dueno2@canchaya.com", this.clave);
    const dueno3 = await c.iniciarSesion("dueno3@canchaya.com", this.clave);
    await c.llamar("registrarEncargado", { nombre: "Luis Ramírez", correo: "encargado@canchaya.com", password: this.clave }, dueno);
    await c.llamar("registrarEncargado", { nombre: "Rosa Díaz", correo: "encargado2@canchaya.com", password: this.clave }, dueno2);
    const encargado = await c.iniciarSesion("encargado@canchaya.com", this.clave);
    const encargado2 = await c.iniciarSesion("encargado2@canchaya.com", this.clave);
    await c.llamar("registrarUsuario", { nombre: "Carlos Pérez", correo: "jugador@canchaya.com", password: this.clave });
    await c.llamar("registrarUsuario", { nombre: "María Rodríguez", correo: "jugador2@canchaya.com", password: this.clave });
    const jugador = await c.iniciarSesion("jugador@canchaya.com", this.clave);
    const jugador2 = await c.iniciarSesion("jugador2@canchaya.com", this.clave);

    // 3. Canchas con su imagen y horarios de hoy a 10 días.
    // Complejo Deportivo Montalbán (Tenis arcilla no tiene reservas: sirve para Eliminar cancha).
    const futbol = await this.cancha(dueno, "Fútbol 5 techada", "futbol", "Montalbán", 30, 10);
    const padel = await this.cancha(dueno, "Pádel 1", "padel", "Montalbán", 20, 4);
    const tenis = await this.cancha(dueno, "Tenis arcilla", "tenis", "Montalbán", 25, 4);
    const basket = await this.cancha(dueno, "Básquet techada", "basket", "Montalbán", 15, 10);
    await this.horarios(encargado, futbol, "16:00", "22:00");
    await this.horarios(encargado, padel, "08:00", "12:00");
    await this.horarios(encargado, tenis, "07:00", "11:00");
    await this.horarios(encargado, basket, "17:00", "21:00");
    // Centro Deportivo San Bernardino.
    const futbol7 = await this.cancha(dueno2, "Fútbol 7 grama sintética", "futbol", "San Bernardino", 40, 14);
    const futbol5b = await this.cancha(dueno2, "Fútbol 5 descubierta", "futbol", "San Bernardino", 25, 10);
    const beisbol = await this.cancha(dueno2, "Diamante de béisbol", "beisbol", "San Bernardino", 35, 18);
    await this.horarios(encargado2, futbol7, "18:00", "22:00");
    await this.horarios(encargado2, futbol5b, "15:00", "20:00");
    await this.horarios(encargado2, beisbol, "08:00", "12:00");
    // Polideportivo La Candelaria.
    const basketC = await this.cancha(dueno3, "Básquet La Candelaria", "basket", "La Candelaria", 12, 10);
    const padelC = await this.cancha(dueno3, "Pádel La Candelaria", "padel", "La Candelaria", 18, 4);
    const tenisC = await this.cancha(dueno3, "Tenis La Candelaria", "tenis", "La Candelaria", 20, 4);
    await this.horarios(dueno3, basketC, "16:00", "21:00");
    await this.horarios(dueno3, padelC, "09:00", "13:00");
    await this.horarios(dueno3, tenisC, "07:00", "10:00");

    // 4. Reservas.
    // Montalbán: dos confirmadas en los próximos días y dos que pasan al mes pasado (comisión por cobrar).
    await c.reservaConfirmada(jugador, dueno, futbol.id, c.fechaMas(2), ["18:00", "19:00"]);
    await c.reservaConfirmada(jugador, dueno, padel.id, c.fechaMas(3), ["09:00"]);
    const pasadaA = await c.reservaConfirmada(jugador, dueno, futbol.id, c.fechaMas(4), ["20:00"]);
    const pasadaB = await c.reservaConfirmada(jugador, dueno, padel.id, c.fechaMas(4), ["10:00", "11:00"]);
    // San Bernardino: una próxima y una del mes pasado.
    await c.reservaConfirmada(jugador, dueno2, futbol7.id, c.fechaMas(2), ["20:00"]);
    const pasadaC = await c.reservaConfirmada(jugador, dueno2, beisbol.id, c.fechaMas(5), ["09:00", "10:00"]);
    this.moverAlMesPasado([pasadaA, pasadaB, pasadaC]);
    // Una reserva con el adelanto enviado que el dueño de Montalbán todavía debe confirmar o rechazar.
    await this.reservaPorConfirmar(jugador2, futbol.id, c.fechaMas(5), ["20:00", "21:00"]);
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
