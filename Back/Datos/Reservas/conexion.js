const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

/**
 * Conexión única a la base de datos SQLite de CanchaYA (patrón Singleton).
 * Abre el archivo, crea las tablas de cada épica y aplica las migraciones.
 * Todas las clases de la lógica usan la misma conexión: ConexionBaseDeDatos.obtener().
 */
class ConexionBaseDeDatos {
  static instancia = null;

  // CANCHAYA_DB_PATH permite probar sin tocar los datos reales; sin esa variable,
  // la aplicación usa el archivo SQLite persistente ubicado junto a este módulo.
  constructor(ruta = process.env.CANCHAYA_DB_PATH || path.join(__dirname, "canchaya.sqlite")) {
    this.ruta = ruta;
    this.carpetaDatos = path.resolve(__dirname, "..");
    this.db = this.abrir();
    this.crearTablas();
    this.migrar();
  }

  /** Devuelve siempre la misma conexión; la crea la primera vez. */
  static obtener() {
    if (!ConexionBaseDeDatos.instancia) {
      ConexionBaseDeDatos.instancia = new ConexionBaseDeDatos();
    }
    return ConexionBaseDeDatos.instancia.db;
  }

  abrir() {
    if (this.ruta !== ":memory:") {
      fs.mkdirSync(path.dirname(this.ruta), { recursive: true });
    }
    const db = new DatabaseSync(this.ruta);
    // SQLite no aplica las relaciones REFERENCES si esta opción está desactivada.
    db.exec("PRAGMA foreign_keys = ON");
    return db;
  }

  // Cada área aporta su esquema. IF NOT EXISTS permite arrancar repetidamente sin
  // recrear tablas ni borrar registros ya persistidos.
  crearTablas() {
    for (const [directorio, archivo] of [
      ["Reservas", "reservas.sql"],
      ["Horarios", "horarios.sql"],
      ["Pagos", "pagos.sql"],
      ["Usuarios", "usuarios.sql"],
      ["Solicitudes", "solicitudes.sql"],
      ["Canchas", "canchas.sql"],
      ["Complejos", "complejos.sql"],
      ["Usuarios", "encargados.sql"],
      ["Pagos", "comisiones.sql"],
      ["Reservas", "cambios_reserva.sql"],
      ["Complejos", "complejos_eliminados.sql"]
    ]) {
      this.db.exec(fs.readFileSync(path.join(this.carpetaDatos, directorio, archivo), "utf8"));
    }
  }

  columnas(tabla) {
    return new Set(this.db.prepare(`PRAGMA table_info(${tabla})`).all().map((columna) => columna.name));
  }

  // Migraciones aditivas: instalan campos nuevos en bases antiguas sin reemplazar
  // la base ni eliminar información de usuarios, reservas o complejos.
  migrar() {
    const columnasReserva = this.columnas("reservas");
    if (!columnasReserva.has("jugador_id")) {
      this.db.exec("ALTER TABLE reservas ADD COLUMN jugador_id TEXT REFERENCES usuarios(id)");
    }
    if (!columnasReserva.has("complejo_id")) {
      this.db.exec("ALTER TABLE reservas ADD COLUMN complejo_id TEXT REFERENCES usuarios(id)");
    }

    const columnasCancha = this.columnas("canchas");
    if (!columnasCancha.has("foto_data")) {
      this.db.exec("ALTER TABLE canchas ADD COLUMN foto_data TEXT");
    }

    // Una base creada con la versión anterior (días y horas dentro de la cancha, sin
    // administrador) no sirve para esta versión: se avisa en vez de fallar más adelante.
    const tablaUsuarios = this.db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'usuarios'").get();
    if (columnasCancha.has("dias_json") || !tablaUsuarios.sql.includes("administrador")) {
      throw new Error(
        `La base de datos ${this.ruta} es de una versión anterior de CanchaYA. `
        + "Bórrala y vuelve a ejecutar npm start para crear una nueva."
      );
    }

    if (!this.columnas("decisiones_reserva").has("motivo_denegacion")) {
      this.db.exec("ALTER TABLE decisiones_reserva ADD COLUMN motivo_denegacion TEXT");
    }

    // Sprint 2: el tipo de cuenta 'encargado'. SQLite no deja cambiar un CHECK, así que
    // la tabla usuarios se copia a una nueva que sí lo acepta, sin perder ninguna cuenta.
    if (!tablaUsuarios.sql.includes("encargado")) {
      this.agregarTipoEncargado();
    }
  }

  /** Rehace la tabla usuarios con el tipo 'encargado' conservando todas las filas. */
  agregarTipoEncargado() {
    const nuevaDefinicion = fs.readFileSync(path.join(this.carpetaDatos, "Usuarios", "usuarios.sql"), "utf8")
      .split("CREATE TABLE IF NOT EXISTS sesiones")[0]
      .replace("CREATE TABLE IF NOT EXISTS usuarios", "CREATE TABLE usuarios_nueva");
    this.db.exec("PRAGMA foreign_keys = OFF");
    try {
      this.db.exec("BEGIN");
      this.db.exec(nuevaDefinicion);
      this.db.exec(`
        INSERT INTO usuarios_nueva (id, nombre, correo, tipo, password_hash, password_salt, creado_en)
        SELECT id, nombre, correo, tipo, password_hash, password_salt, creado_en FROM usuarios
      `);
      this.db.exec("DROP TABLE usuarios");
      this.db.exec("ALTER TABLE usuarios_nueva RENAME TO usuarios");
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    } finally {
      this.db.exec("PRAGMA foreign_keys = ON");
    }
  }
}

// Las demás clases siguen recibiendo la conexión igual que antes.
module.exports = ConexionBaseDeDatos.obtener();
