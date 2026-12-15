/**
 * Clase entidad Encargado (Sprint 2): la persona que atiende un complejo deportivo.
 * Tiene su propia cuenta (tipo 'encargado') y pertenece a un solo complejo.
 * Maneja los horarios de las canchas y las reservas que recibe el complejo.
 */
class Encargado {
  constructor({ id, nombre, correo, complejoId, creadoEn = null }) {
    this.id = id;                 // id de su cuenta en la tabla usuarios
    this.nombre = nombre;         // nombre y apellido
    this.correo = correo;         // correo con el que inicia sesión
    this.complejoId = complejoId; // complejo donde trabaja
    this.creadoEn = creadoEn;     // fecha en que el dueño lo registró
  }

  /** Crea el objeto a partir de una fila de la base de datos. */
  static desdeFila(fila) {
    return new Encargado({
      id: fila.id, nombre: fila.nombre, correo: fila.correo, complejoId: fila.complejo_id, creadoEn: fila.creado_en
    });
  }
}

module.exports = { Encargado };
