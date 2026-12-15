const { LogicaBase } = require("../Pantalla_principal/logica_base");
const deportes = require("../../Datos/Canchas/catalogo");

/**
 * Historia «Ver detalles del complejo» (épica Canchas, Sprint 2). Actor: Jugador.
 * Antes de reservar, el jugador ve la ficha del complejo: nombre, dirección, zona,
 * teléfono, deportes que ofrece y todas sus canchas con precio y capacidad.
 * Solo se muestran complejos aprobados que no eliminaron su registro.
 */
class FichaDeComplejo extends LogicaBase {
  constructor(database) {
    super(database);
    this.deportes = deportes; // catálogo para mostrar el nombre de cada deporte
  }

  /** Datos públicos del complejo (null si no existe, no está aprobado o se dio de baja). */
  buscarComplejo(complejoId) {
    if (typeof complejoId !== "string" || complejoId === "") return null;
    return this.db.prepare(`
      SELECT u.id, u.nombre, c.direccion, c.zona, c.dueno_telefono AS telefono, c.deportes_json
      FROM complejos c JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.usuario_id = ? AND c.estado = 'Aprobado'
        AND NOT EXISTS (SELECT 1 FROM complejos_eliminados e WHERE e.usuario_id = c.usuario_id)
    `).get(complejoId) || null;
  }

  /** Arma la ficha con los deportes y las canchas del complejo. */
  armarFicha(fila) {
    const canchas = this.db.prepare("SELECT id FROM canchas WHERE complejo_id = ? ORDER BY nombre")
      .all(fila.id).map(({ id }) => this.servidor.buscarCancha(id)).filter(Boolean);
    return {
      id: fila.id,
      nombre: fila.nombre,
      direccion: fila.direccion,
      zona: `${fila.zona}, Caracas`,
      telefono: fila.telefono,
      deportes: JSON.parse(fila.deportes_json)
        .map((id) => this.deportes.find((deporte) => deporte.id === id))
        .filter(Boolean)
        .map(({ id, nombre, icono }) => ({ id, nombre, icono })),
      canchas
    };
  }

  // Acción «verDetallesDelComplejo» de la API (POST /api, ver Back/API/api.js). Cualquiera puede verla.
  atenderVerDetalles(req, res) {
    const fila = this.buscarComplejo(req.body?.id);
    if (!fila) {
      return res.status(404).json({ error: "No se encontró ese complejo." });
    }
    res.json({ complejo: this.armarFicha(fila) });
  }
}

module.exports = { FichaDeComplejo };
