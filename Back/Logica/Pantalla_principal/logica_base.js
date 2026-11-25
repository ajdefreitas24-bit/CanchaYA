const db = require("../../Datos/Reservas/conexion");

/**
 * Clase padre de todas las clases de la capa de lógica (Back/Logica).
 * Guarda la conexión a la base de datos y, cuando la API la conecta, el servidor,
 * que ofrece las ayudas comunes (fechas, canchas, imágenes y sesión).
 */
class LogicaBase {
  constructor(database = db) {
    this.db = database;
    this.servidor = null;
  }

  /** La API (Back/API/api.js) conecta cada clase con el servidor al arrancar. */
  conectar(servidor) {
    this.servidor = servidor;
  }
}

module.exports = { LogicaBase };
