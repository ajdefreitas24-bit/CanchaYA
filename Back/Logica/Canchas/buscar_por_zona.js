const { LogicaBase } = require("../Pantalla_principal/logica_base");
const ubicacionesCaracas = require("../../Datos/Canchas/ubicaciones");

/**
 * Historia «Buscar por zona» (épica Canchas).
 * El jugador elige una zona de Caracas y ve las canchas registradas en ella,
 * sin tener que elegir antes un deporte.
 */
class BuscarPorZona extends LogicaBase {
  /** Devuelve las canchas cuyo sector coincide con la zona elegida. */
  buscar(zona, servidor) {
    return this.db.prepare("SELECT id FROM canchas ORDER BY creada_en DESC")
      .all().map(({ id }) => servidor.buscarCancha(id))
      .filter((cancha) => cancha.ubicacionSector === zona);
  }

  // La zona debe estar en la lista de sectores de Caracas.
  // Acción «buscarCanchasPorZona» de la API (POST /api, ver Back/API/api.js).
  atenderBuscarPorZona(req, res) {
    const servidor = this.servidor;
    if (!ubicacionesCaracas.includes(req.body.zona)) {
      return res.status(400).json({ error: "Selecciona una zona válida de Caracas." });
    }
    res.json(this.buscar(req.body.zona, servidor));
  }
}

module.exports = { BuscarPorZona };
