const { LogicaBase } = require("../Pantalla_principal/logica_base");
const deportes = require("../../Datos/Canchas/catalogo");
const ubicacionesCaracas = require("../../Datos/Canchas/ubicaciones");

/**
 * Reglas que comparten las historias «Agregar cancha» y «Modificar cancha» (épica Canchas).
 * Revisa los datos del formulario de una cancha, el complejo de la cuenta y que
 * el nombre no se repita dentro del mismo complejo.
 */
class ValidadorDeCanchas extends LogicaBase {
  constructor(database) {
    super(database);
    this.deportes = deportes;                 // Catálogo de deportes permitidos (los 5 de las restricciones).
    this.ubicaciones = ubicacionesCaracas;    // Sectores de Caracas que se pueden elegir.
    this.capacidadMaxima = 300;               // Personas como máximo por cancha.
    this.precioMaximo = 1000000;              // USD por hora como máximo.
  }

  /** Busca el complejo de la cuenta: su estado, su zona y los deportes que ofrece. */
  buscarComplejo(usuarioId) {
    const fila = this.db.prepare("SELECT estado, zona, deportes_json FROM complejos WHERE usuario_id = ?").get(usuarioId);
    return fila ? { estado: fila.estado, zona: fila.zona, deportes: JSON.parse(fila.deportes_json) } : null;
  }

  /** Indica si el complejo puede trabajar con sus canchas (si existe, debe estar aprobado). */
  complejoAprobado(complejo) {
    return !complejo || complejo.estado === "Aprobado";
  }

  /** Revisa los campos del formulario y devuelve los valores limpios o el primer error. */
  validarDatos(datos, complejo) {
    const { deporteId, nombre, ubicacion, capacidad, precioPorHora } = datos;
    const nombreNormalizado = typeof nombre === "string" ? nombre.trim() : "";
    const capacidadNumero = Number(capacidad);
    const precioNumero = Number(precioPorHora);

    if (!this.deportes.some((deporte) => deporte.id === deporteId)) {
      return { error: "Selecciona uno de los deportes disponibles." };
    }
    if (complejo && !complejo.deportes.includes(deporteId)) {
      return { error: "Tu complejo no ofrece ese deporte. Elige uno de los que registraste." };
    }
    if (nombreNormalizado.length < 2 || nombreNormalizado.length > 80) {
      return { error: "El nombre de la cancha debe tener entre 2 y 80 caracteres." };
    }
    if (typeof ubicacion !== "string" || !this.ubicaciones.includes(ubicacion)) {
      return { error: "Selecciona una ubicación válida de Caracas, Venezuela." };
    }
    if (!Number.isInteger(capacidadNumero) || capacidadNumero < 1 || capacidadNumero > this.capacidadMaxima) {
      return { error: `La capacidad debe ser un número entero entre 1 y ${this.capacidadMaxima} personas.` };
    }
    if (!Number.isFinite(precioNumero) || precioNumero < 0.01 || precioNumero > this.precioMaximo) {
      return { error: "Indica un precio por hora válido en USD (mayor que 0)." };
    }
    return {
      datos: {
        deporteId,
        nombre: nombreNormalizado,
        ubicacion: `${ubicacion}, Caracas, Venezuela`,
        capacidad: capacidadNumero,
        precioPorHora: precioNumero
      }
    };
  }

  /** Indica si el complejo ya tiene otra cancha con ese nombre (sin importar mayúsculas). */
  existeNombre(complejoId, nombre, idExcluido = "") {
    return Boolean(this.db.prepare(`
      SELECT 1 FROM canchas WHERE complejo_id = ? AND nombre = ? COLLATE NOCASE AND id <> ?
    `).get(complejoId, nombre, idExcluido));
  }
}

module.exports = { ValidadorDeCanchas };
