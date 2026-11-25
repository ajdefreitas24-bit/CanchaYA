const deportes = require("../../Datos/Canchas/catalogo");
const ubicacionesCaracas = require("../../Datos/Canchas/ubicaciones");
const { LogicaBase } = require("../Pantalla_principal/logica_base");

/**
 * Catálogo de canchas: los datos comunes que usan varias historias
 * (deportes, sectores de Caracas, búsqueda por deporte y una cancha).
 */
class CatalogoDeCanchas extends LogicaBase {
  // Acción «listarDeportes» de la API (POST /api, ver Back/API/api.js).
  /** Catálogo de deportes, conteo de canchas y fecha del servidor. */
  atenderDeportes(req, res) {
    const conteos = new Map(this.db.prepare(`
      SELECT deporte_id, COUNT(*) AS cantidad
      FROM canchas
      GROUP BY deporte_id
    `).all().map(({ deporte_id, cantidad }) => [deporte_id, cantidad]));
    res.json({
      fechaActual: this.servidor.fechaLocal(),
      cantidadCanchas: [...conteos.values()].reduce((total, cantidad) => total + cantidad, 0),
      deportes: deportes.map((deporte) => ({
        ...deporte,
        cantidadCanchas: conteos.get(deporte.id) || 0
      }))
    });
  }

  // Acción «listarUbicaciones» de la API (POST /api, ver Back/API/api.js).
  /** Lista controlada de sectores de Caracas. */
  atenderUbicaciones(req, res) {
    res.json({ ubicaciones: ubicacionesCaracas });
  }

  // Acción «buscarCanchasPorDeporte» de la API (POST /api, ver Back/API/api.js).
  /** Busca canchas por deporte del catálogo oficial. */
  atenderCanchas(req, res) {
    if (typeof req.body.deporte !== "string" || !deportes.some((deporte) => deporte.id === req.body.deporte)) {
      return res.status(400).json({ error: "Selecciona un deporte válido." });
    }

    const canchas = this.db.prepare(`
      SELECT id FROM canchas WHERE deporte_id = ? ORDER BY creada_en DESC
    `).all(req.body.deporte).map(({ id }) => this.servidor.buscarCancha(id));
    res.json(canchas);
  }

  // Acción «verCancha» de la API (POST /api, ver Back/API/api.js).
  /** Una cancha en el formato completo de la interfaz. */
  atenderCancha(req, res) {
    const cancha = this.servidor.buscarCancha(req.body.id);
    if (!cancha) {
      return res.status(404).json({ error: "No se encontró la cancha." });
    }
    res.json(cancha);
  }
}

module.exports = { CatalogoDeCanchas };
