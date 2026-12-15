const { LogicaBase } = require("../Pantalla_principal/logica_base");
const deportes = require("../../Datos/Canchas/catalogo");
const ubicacionesCaracas = require("../../Datos/Canchas/ubicaciones");

/**
 * Historia «Filtrar por deporte» (épica Canchas, Sprint 2). Actor: Jugador.
 * Después de buscar canchas (por ejemplo, por zona), el jugador deja solo las de un deporte.
 * La zona es opcional: sin zona, filtra todas las canchas de Caracas.
 */
class FiltroPorDeporte extends LogicaBase {
  constructor(database) {
    super(database);
    this.deportes = deportes;           // deportes que se pueden elegir
    this.ubicaciones = ubicacionesCaracas; // zonas válidas
  }

  /** Revisa el deporte y la zona; devuelve el primer error o null. */
  validar(deporte, zona) {
    if (typeof deporte !== "string" || !this.deportes.some((item) => item.id === deporte)) {
      return "Selecciona un deporte válido.";
    }
    if (zona !== undefined && zona !== null && zona !== "" && !this.ubicaciones.includes(zona)) {
      return "Selecciona una zona válida de Caracas.";
    }
    return null;
  }

  /** Canchas del deporte, y de la zona si se indicó. */
  filtrar(deporte, zona) {
    return this.db.prepare("SELECT id FROM canchas WHERE deporte_id = ? ORDER BY creada_en DESC")
      .all(deporte).map(({ id }) => this.servidor.buscarCancha(id))
      .filter((cancha) => cancha && (!zona || cancha.ubicacionSector === zona));
  }

  // Acción «filtrarCanchasPorDeporte» de la API (POST /api, ver Back/API/api.js).
  atenderFiltrar(req, res) {
    const { deporte, zona } = req.body || {};
    const error = this.validar(deporte, zona);
    if (error) return res.status(400).json({ error });
    res.json({ canchas: this.filtrar(deporte, zona || null) });
  }
}

module.exports = { FiltroPorDeporte };
