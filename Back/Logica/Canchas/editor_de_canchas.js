const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { ValidadorDeCanchas } = require("./validador_de_canchas");

/**
 * Historia «Modificar cancha» (épica Canchas, Sprint 2). Actor: Dueño del complejo.
 * El dueño cambia los datos de una cancha que ya publicó: nombre, deporte, sector,
 * capacidad, precio por hora y foto (la foto es opcional: si no manda otra, se queda la anterior).
 * Las reservas ya hechas guardan una copia de la cancha (cancha_json), así que
 * conservan el precio con el que se reservaron; el precio nuevo vale para las reservas nuevas.
 */
class EditorDeCanchas extends LogicaBase {
  constructor(database) {
    super(database);
    this.validador = new ValidadorDeCanchas(database); // composición: mismas reglas que Agregar cancha
  }

  /** Busca la cancha solo entre las del complejo que inició sesión (null si no es suya). */
  buscarCanchaPropia(canchaId, complejoId) {
    if (typeof canchaId !== "string" || canchaId === "") return null;
    return this.db.prepare("SELECT id, foto_data FROM canchas WHERE id = ? AND complejo_id = ?").get(canchaId, complejoId) || null;
  }

  /** Guarda los datos nuevos; si no llegó foto nueva, conserva la que tenía. */
  guardarCambios(canchaId, complejoId, datos, fotoNueva, fotoAnterior) {
    this.db.prepare(`
      UPDATE canchas
      SET deporte_id = ?, nombre = ?, ubicacion = ?, capacidad = ?, precio_por_hora = ?, foto_data = ?
      WHERE id = ? AND complejo_id = ?
    `).run(
      datos.deporteId, datos.nombre, datos.ubicacion, datos.capacidad, datos.precioPorHora,
      fotoNueva || fotoAnterior, canchaId, complejoId
    );
  }

  // Modifica una cancha propia del complejo aprobado.
  // Acción «modificarCancha» de la API (POST /api, ver Back/API/api.js).
  atenderModificarCancha(req, res) {
    const servidor = this.servidor;
    const datos = req.body || {};
    const complejoId = req.complejoId;

    // 1. El complejo debe estar aprobado.
    const complejo = this.validador.buscarComplejo(complejoId);
    if (!this.validador.complejoAprobado(complejo)) {
      return res.status(403).json({ error: "Tu complejo todavía no está aprobado." });
    }
    // 2. La cancha debe ser de este complejo.
    const cancha = this.buscarCanchaPropia(datos.id, complejoId);
    if (!cancha) {
      return res.status(404).json({ error: "No se encontró una cancha de este complejo con ese identificador." });
    }
    // 3. Los datos nuevos deben cumplir las mismas reglas que al agregarla.
    const validacion = this.validador.validarDatos(datos, complejo);
    if (validacion.error) return res.status(400).json({ error: validacion.error });
    // 4. La foto es opcional, pero si llega debe ser una imagen válida.
    const traeFoto = datos.foto !== undefined && datos.foto !== null && datos.foto !== "";
    if (traeFoto && !servidor.obtenerExtensionImagen(datos.foto)) {
      return res.status(400).json({ error: "La foto debe ser PNG, JPG o WEBP y no superar 5 MB." });
    }
    // 5. El nombre no se puede repetir dentro del complejo.
    if (this.validador.existeNombre(complejoId, validacion.datos.nombre, cancha.id)) {
      return res.status(409).json({ error: "Ya tienes una cancha con ese nombre." });
    }
    // 6. Guardar y devolver la cancha actualizada.
    this.guardarCambios(cancha.id, complejoId, validacion.datos, traeFoto ? datos.foto : null, cancha.foto_data);
    res.json({ cancha: servidor.buscarCancha(cancha.id) });
  }
}

module.exports = { EditorDeCanchas };
