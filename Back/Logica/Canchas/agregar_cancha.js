const crypto = require("node:crypto");
const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { ValidadorDeCanchas } = require("./validador_de_canchas");

/**
 * Historia «Agregar cancha» (épica Canchas).
 * El complejo aprobado registra una cancha con su deporte, nombre, sector,
 * capacidad, precio por hora y foto. Los horarios de la cancha se agregan
 * después con la historia «Agregar horario». Para cambiar una cancha ya
 * publicada está la historia «Modificar cancha» (editor_de_canchas.js).
 */
class AgregarCancha extends LogicaBase {
  constructor(database) {
    super(database);
    this.validador = new ValidadorDeCanchas(database); // composición: reglas compartidas con Modificar cancha
  }

  // Lista las canchas del complejo, junto con su zona y los deportes que ofrece.
  // Acción «listarCanchasDelComplejo» de la API (POST /api, ver Back/API/api.js).
  atenderListarCanchas(req, res) {
    const servidor = this.servidor;
    const complejo = this.validador.buscarComplejo(req.usuario.id);
    const canchas = this.db.prepare(`
      SELECT id FROM canchas WHERE complejo_id = ? ORDER BY creada_en DESC
    `).all(req.usuario.id).map(({ id }) => servidor.buscarCancha(id));
    res.json({
      canchas,
      zona: complejo?.zona || null,
      deportes: complejo ? complejo.deportes : this.validador.deportes.map((deporte) => deporte.id)
    });
  }

  // Crea una cancha vinculada al complejo y exige una foto válida.
  // Acción «agregarCancha» de la API (POST /api, ver Back/API/api.js).
  atenderAgregarCancha(req, res) {
    const servidor = this.servidor;
    const complejo = this.validador.buscarComplejo(req.usuario.id);
    if (!this.validador.complejoAprobado(complejo)) {
      return res.status(403).json({ error: "Tu complejo todavía no está aprobado." });
    }
    const validacion = this.validador.validarDatos(req.body || {}, complejo);
    if (validacion.error) return res.status(400).json({ error: validacion.error });
    const { deporteId, nombre, ubicacion, capacidad, precioPorHora } = validacion.datos;
    const foto = servidor.obtenerExtensionImagen(req.body?.foto);
    if (!foto) {
      return res.status(400).json({ error: "Adjunta una foto PNG, JPG o WEBP de la cancha (máximo 5 MB)." });
    }
    if (this.validador.existeNombre(req.usuario.id, nombre)) {
      return res.status(409).json({ error: "Ya tienes una cancha con ese nombre." });
    }

    const id = crypto.randomUUID();
    this.db.prepare(`
      INSERT INTO canchas (id, complejo_id, deporte_id, nombre, ubicacion, capacidad, precio_por_hora, foto_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, req.usuario.id, deporteId, nombre, ubicacion, capacidad, precioPorHora, req.body.foto);
    res.status(201).json({ cancha: servidor.buscarCancha(id) });
  }
}

module.exports = { AgregarCancha };
