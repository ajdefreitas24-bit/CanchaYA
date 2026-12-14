/**
 * Historia «Generar reporte de ingresos» (épica Pagos, Sprint 2). Página Pagos/reporte_ingresos.html.
 * Actor: Administrador de CanchaYA. Elige un rango de meses y ve lo cobrado y lo que falta por
 * cobrar, mes por mes y por complejo. Puede imprimirlo (o guardarlo en PDF) y descargarlo en CSV.
 * Acción de la API: «generarReporteDeIngresos».
 */
class ReporteDeIngresosPagina extends Pagina {
  constructor() {
    super();
    this.reporte = null;
    this.formulario = this.$("#report-form");
    this.resultado = this.$("#report-result");
    this.error = this.$("#report-error");
    this.formulario.addEventListener("submit", (evento) => this.generar(evento));
    this.$("#print-report").addEventListener("click", () => window.print());
    this.$("#download-report").addEventListener("click", () => this.descargarCSV());
    this.conectarCerrarSesion(this.$("#logout-button"));
    this.iniciar();
  }

  async iniciar() {
    if (!(await this.exigirSesion("administrador"))) return;
    const hoy = Formato.hoy().slice(0, 7);
    this.formulario.elements.desde.value = `${hoy.slice(0, 4)}-01`;
    this.formulario.elements.hasta.value = hoy;
  }

  dinero(valor) {
    return `$${Number(valor).toFixed(2)}`;
  }

  async generar(evento) {
    evento.preventDefault();
    this.mostrarTexto(this.error);
    try {
      this.reporte = await this.api.llamar("generarReporteDeIngresos", {
        desde: this.formulario.elements.desde.value, hasta: this.formulario.elements.hasta.value
      });
      this.mostrar();
    } catch (error) {
      this.mostrarTexto(this.error, error.message);
    }
  }

  tabla(titulo, filas, totales) {
    const fila = (item) => `<tr><td>${Formato.escaparHTML(item.nombre)}</td><td class="numero">${item.reservas}</td>
      <td class="numero">${this.dinero(item.ventasUsd)}</td><td class="numero">${this.dinero(item.cobradoUsd)}</td><td class="numero">${this.dinero(item.porCobrarUsd)}</td></tr>`;
    return `
      <h2>${titulo}</h2>
      <table class="data-table">
        <thead><tr><th></th><th class="numero">Reservas</th><th class="numero">Ventas de los complejos</th><th class="numero">Cobrado</th><th class="numero">Por cobrar</th></tr></thead>
        <tbody>${filas.map(fila).join("") || '<tr><td colspan="5">Sin datos en este rango.</td></tr>'}</tbody>
        <tfoot>${fila({ nombre: "Total", ...totales })}</tfoot>
      </table>`;
  }

  mostrar() {
    const r = this.reporte;
    this.resultado.innerHTML = `
      <div class="stat-row">
        <div class="stat-box"><strong>${this.dinero(r.totales.cobradoUsd)}</strong><span>Ingresos cobrados</span></div>
        <div class="stat-box"><strong>${this.dinero(r.totales.porCobrarUsd)}</strong><span>Por cobrar</span></div>
        <div class="stat-box"><strong>${r.totales.reservas}</strong><span>Reservas confirmadas</span></div>
      </div>
      ${this.tabla("Por mes", r.porMes, r.totales)}
      ${this.tabla("Por complejo", r.porComplejo, r.totales)}`;
    this.resultado.hidden = false;
    this.$("#report-actions").hidden = false;
  }

  /** Arma un archivo CSV con la tabla por mes y por complejo y lo descarga. */
  descargarCSV() {
    if (!this.reporte) return;
    const lineas = [["Tipo", "Nombre", "Reservas", "Ventas USD", "Cobrado USD", "Por cobrar USD"]];
    for (const [tipo, filas] of [["Mes", this.reporte.porMes], ["Complejo", this.reporte.porComplejo]]) {
      for (const f of filas) lineas.push([tipo, f.nombre, f.reservas, f.ventasUsd, f.cobradoUsd, f.porCobrarUsd]);
    }
    const t = this.reporte.totales;
    lineas.push(["Total", "", t.reservas, t.ventasUsd, t.cobradoUsd, t.porCobrarUsd]);
    const texto = lineas.map((linea) => linea.map((valor) => `"${String(valor).replace(/"/g, '""')}"`).join(";")).join("\n");
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob(["﻿" + texto], { type: "text/csv;charset=utf-8" }));
    enlace.download = `reporte-ingresos-${this.reporte.desde}-a-${this.reporte.hasta}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }
}

new ReporteDeIngresosPagina();
