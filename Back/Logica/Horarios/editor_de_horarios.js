const { LogicaBase } = require("../Pantalla_principal/logica_base");
const { AgregarHorario } = require("./agregar_horario");
const { AgendaDeReservas } = require("../Reservas/agenda_de_reservas");

/**
 * Historia «Modificar horario» (épica Horarios, Sprint 2). Actor: Encargado del complejo
 * (el dueño también puede). Cambia la cancha, la fecha o las horas de un horario ya registrado.
 * Reglas: el horario debe ser del complejo; los datos nuevos cumplen las mismas reglas que
 * «Agregar horario»; no puede chocar con otro horario de la cancha; y si ya hay reservas
 * activas dentro del horario, no se puede cambiar (primero hay que atender esas reservas).
 */
class EditorDeHorarios extends LogicaBase {
  constructor(database) {
    super(database);
    this.reglas = new AgregarHorario(database);  // composición: mismas validaciones que Agregar horario
    this.agenda = new AgendaDeReservas(database); // composición: cuenta reservas activas
  }

  /** Busca el horario solo entre los del complejo (null si no es suyo). */
  buscarHorarioPropio(horarioId, complejoId) {
    if (typeof horarioId !== "string" || horarioId === "") return null;
    return this.db.prepare(`
      SELECT h.id, h.cancha_id AS canchaId, h.fecha, h.hora_inicio AS horaInicio, h.hora_fin AS horaFin
      FROM horarios h JOIN canchas c ON c.id = h.cancha_id
      WHERE h.id = ? AND c.complejo_id = ?
    `).get(horarioId, complejoId) || null;
  }

  /** Horario con el que chocaría, sin contarse a sí mismo. */
  buscarChoque(horarioNuevo, horarioId) {
    return this.db.prepare(`
      SELECT id, fecha, hora_inicio AS horaInicio, hora_fin AS horaFin
      FROM horarios WHERE cancha_id = ? AND fecha = ? AND id <> ?
    `).all(horarioNuevo.canchaId, horarioNuevo.fecha, horarioId)
      .find((existente) => this.reglas.seSuperponen(horarioNuevo, existente)) || null;
  }

  guardar(horarioId, horario) {
    this.db.prepare("UPDATE horarios SET cancha_id = ?, fecha = ?, hora_inicio = ?, hora_fin = ? WHERE id = ?")
      .run(horario.canchaId, horario.fecha, horario.horaInicio, horario.horaFin, horarioId);
    return { id: horarioId, ...horario };
  }

  // Acción «modificarHorario» de la API (POST /api, ver Back/API/api.js).
  atenderModificarHorario(req, res) {
    const servidor = this.servidor;
    const datos = req.body || {};

    // 1. El horario debe ser de este complejo.
    const actual = this.buscarHorarioPropio(datos.id, req.complejoId);
    if (!actual) {
      return res.status(404).json({ error: "No se encontró ese horario en tu complejo." });
    }
    // 2. No se puede cambiar si ya tiene reservas activas.
    const reservas = this.agenda.contarDentroDeHorario(actual, servidor.fechaLocal());
    if (reservas > 0) {
      return res.status(409).json({
        error: `Este horario ya tiene ${reservas} ${reservas === 1 ? "reserva activa" : "reservas activas"}; no se puede modificar.`
      });
    }
    // 3. Validar los datos nuevos con las reglas de Agregar horario.
    const canchas = this.reglas.buscarCanchasDelComplejo(req.complejoId);
    const validacion = this.reglas.validarDatos({ canchaId: actual.canchaId, ...datos }, canchas, servidor);
    if (!validacion.valido) {
      return res.status(400).json({ error: "Revisa los datos faltantes o inválidos.", errores: validacion.errores });
    }
    // 4. No puede chocar con otro horario de la misma cancha.
    const choque = this.buscarChoque(validacion.horario, actual.id);
    if (choque) {
      return res.status(409).json({
        error: `El horario se superpone con el de ${choque.horaInicio} a ${choque.horaFin} del ${choque.fecha} en esa cancha.`
      });
    }
    // 5. Guardar.
    res.json({ mensaje: "Horario modificado con éxito", horario: this.guardar(actual.id, validacion.horario) });
  }
}

module.exports = { EditorDeHorarios };
