/**
 * Ventana que pide confirmar una acción que no se puede deshacer (por ejemplo, eliminar).
 * Hereda de VentanaMensaje. confirmar() devuelve una promesa que se cumple con
 * true si el usuario presiona el botón de confirmar, o false si presiona «Cancelar».
 */
class VentanaConfirmacion extends VentanaMensaje {
  confirmar(texto, { boton = "Eliminar", cancelar = "Cancelar" } = {}) {
    return new Promise((resolve) => {
      const fondo = document.createElement("div");
      fondo.className = "message-backdrop";
      fondo.innerHTML = `
        <div class="message-box message-warning" role="alertdialog" aria-modal="true" aria-labelledby="confirm-text">
          <span class="message-icon" aria-hidden="true">!</span>
          <p id="confirm-text"></p>
          <div class="court-form-actions">
            <button class="secondary-button" type="button" data-respuesta="no"></button>
            <button class="primary-button" type="button" data-respuesta="si"></button>
          </div>
        </div>`;
      fondo.querySelector("p").textContent = texto;
      const botonNo = fondo.querySelector('[data-respuesta="no"]');
      const botonSi = fondo.querySelector('[data-respuesta="si"]');
      botonNo.textContent = cancelar;
      botonSi.textContent = boton;
      const responder = (respuesta) => {
        fondo.remove();
        resolve(respuesta);
      };
      botonNo.addEventListener("click", () => responder(false));
      botonSi.addEventListener("click", () => responder(true));
      document.body.append(fondo);
      botonNo.focus();
    });
  }
}
