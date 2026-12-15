window.supervisorAutenticado = false;
window._paginaPendiente = null;
window._navBtnPendiente = null;

// Contraseña fija para entrar a Supervisión Ambiental
const CONTRASENA_SUPERVISION = "Corona_2026";

function _escSupervisor(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function _asegurarContenedorGuardados() {
  let sec = document.getElementById("apartadoGuardadosSupervisor");
  if (!sec) {
    const pagSup = document.getElementById("supervision");
    if (!pagSup) return null;
    sec = document.createElement("div");
    sec.id = "apartadoGuardadosSupervisor";
    sec.style.cssText = "display:none; margin-top:20px; padding:16px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;";
    sec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
        <h3 style="margin:0; color:#0f172a;">🖼️ Inventarios Guardados en Plataforma (Solo Supervisor)</h3>
        <span style="font-size:12px; color:#475569;">Vista guardada tal como se revisó</span>
      </div>
      <div id="galeriaGuardadosSupervisor" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:14px;"></div>
    `;
    pagSup.appendChild(sec);
  }
  return sec;
}

function _actualizarVisibilidadGuardados() {
  const sec = _asegurarContenedorGuardados();
  const gal = document.getElementById("galeriaGuardadosSupervisor");
  if (!sec || !gal) return;

  if (!window.supervisorAutenticado) {
    sec.style.display = "none";
    gal.innerHTML = "";
    return;
  }

  sec.style.display = "block";
  renderizarGaleriaSupervisor();
}

function _actualizarBadgeSupervisor(correo) {
  const btnEntrar = document.getElementById("btnIngresarSupervisor");
  const badge = document.getElementById("infoSupervisorActivo");
  const lbl = document.getElementById("lblCorreoSupervisor");

  if (window.supervisorAutenticado) {
    if (btnEntrar) btnEntrar.style.display = "none";
    if (badge) badge.style.display = "inline-flex";
    if (lbl) lbl.textContent = correo || "Supervisor";
  } else {
    if (btnEntrar) btnEntrar.style.display = "inline-block";
    if (badge) badge.style.display = "none";
    if (lbl) lbl.textContent = "";
  }
  _actualizarVisibilidadGuardados();
}

async function verificarSesionSupervisor() {
  try {
    const resp = await fetch("/api/supervisor/estado");
    const data = await resp.json();
    if (data && data.autenticado) {
      window.supervisorAutenticado = true;
      _actualizarBadgeSupervisor(data.correo || "Supervisor");
    } else {
      window.supervisorAutenticado = false;
      _actualizarBadgeSupervisor("");
    }
  } catch (e) {
    _actualizarBadgeSupervisor("");
  }
}

function abrirModalLogin(paginaDestino, btn) {
  window._paginaPendiente = paginaDestino || "supervision";
  window._navBtnPendiente = btn || null;

  const modal = document.getElementById("modalLoginSupervisor");
  const errEl = document.getElementById("errorLoginSupervisor");
  const passEl = document.getElementById("txtPasswordSupervisor");
  if (errEl) {
    errEl.style.display = "none";
    errEl.textContent = "";
  }
  if (passEl) passEl.value = "";
  if (modal) {
    modal.style.display = "flex";
    if (passEl) setTimeout(() => passEl.focus(), 50);
  }
}

function cerrarModalLogin() {
  const modal = document.getElementById("modalLoginSupervisor");
  if (modal) modal.style.display = "none";
  window._paginaPendiente = null;
  window._navBtnPendiente = null;
}

function entrarASupervisionAmbiental(btn) {
  if (window.supervisorAutenticado) {
    _abrirVistaSupervisionDirecta(btn || null);
    return;
  }
  abrirModalLogin("supervision", btn || null);
}

function _abrirVistaSupervisionDirecta(btn) {
  if (typeof window._mostrarPaginaOriginal === "function") {
    window._mostrarPaginaOriginal("supervision", btn || null);
    _actualizarVisibilidadGuardados();
    return;
  }
  document.querySelectorAll(".pagina, .seccion-pagina, [data-pagina]").forEach(el => {
    el.classList.remove("visible", "activa", "active");
    if (el.id === "supervision") {
      el.classList.add("visible", "activa");
      el.style.display = "block";
    } else if (el.classList.contains("pagina")) {
      el.style.display = "none";
    }
  });
  const sec = document.getElementById("supervision");
  if (sec) sec.style.display = "block";
  _actualizarVisibilidadGuardados();
}

// Intercepta cualquier llamada a mostrarPagina("supervision") desde el HTML
(function instalarCandadoSupervision() {
  const envolver = () => {
    if (typeof window.mostrarPagina === "function" && !window._candadoInstalado) {
      window._mostrarPaginaOriginal = window.mostrarPagina;
      window._candadoInstalado = true;

      window.mostrarPagina = function (nombrePagina, btn) {
        if (nombrePagina === "supervision" && !window.supervisorAutenticado) {
          abrirModalLogin("supervision", btn || null);
          return false;
        }
        const res = window._mostrarPaginaOriginal.apply(this, arguments);
        if (nombrePagina === "supervision") {
          _actualizarVisibilidadGuardados();
        }
        return res;
      };
    }
  };

  envolver();
  window.addEventListener("DOMContentLoaded", envolver);
  setTimeout(envolver, 200);
})();

async function autenticarSupervisor() {
  const correoEl = document.getElementById("txtCorreoSupervisor");
  const passEl = document.getElementById("txtPasswordSupervisor");
  const errEl = document.getElementById("errorLoginSupervisor");

  const correo = (correoEl ? correoEl.value : "").trim();
  const password = passEl ? passEl.value.trim() : "";

  if (!password) {
    if (errEl) {
      errEl.textContent = "Ingresa tu contraseña.";
      errEl.style.display = "block";
    }
    return;
  }

  if (password === CONTRASENA_SUPERVISION) {
    window.supervisorAutenticado = true;
    _actualizarBadgeSupervisor(correo || "Supervisor");
    const btnDestino = window._navBtnPendiente;
    cerrarModalLogin();
    _abrirVistaSupervisionDirecta(btnDestino);
    return;
  }

  try {
    const resp = await fetch("/api/supervisor/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, password }),
    });
    const data = await resp.json();

    if (!resp.ok || !data.ok) {
      if (errEl) {
        errEl.textContent = data.error || "Contraseña incorrecta.";
        errEl.style.display = "block";
      }
      return;
    }

    window.supervisorAutenticado = true;
    _actualizarBadgeSupervisor(data.correo || correo || "Supervisor");
    const btnDestino = window._navBtnPendiente;
    cerrarModalLogin();
    _abrirVistaSupervisionDirecta(btnDestino);
  } catch (err) {
    if (errEl) {
      errEl.textContent = "Contraseña incorrecta.";
      errEl.style.display = "block";
    }
  }
}

async function cerrarSesionSupervisor() {
  try {
    await fetch("/api/supervisor/logout", { method: "POST" });
  } catch (e) {}

  window.supervisorAutenticado = false;
  _actualizarBadgeSupervisor("");

  const pagSup = document.getElementById("supervision");
  if (pagSup && (pagSup.classList.contains("visible") || pagSup.style.display === "block")) {
    if (typeof window._mostrarPaginaOriginal === "function") {
      window._mostrarPaginaOriginal("inicio", document.querySelector(".nav-boton"));
    } else if (typeof mostrarPagina === "function") {
      mostrarPagina("inicio", document.querySelector(".nav-boton"));
    }
  }
}

function actualizarTodo() {
  if (typeof renderizarAreas === "function") {
    renderizarAreas();
  }

  let pend = 0, aprob = 0, obs = 0;
  const tbody = document.getElementById("tablaSupervision");
  if (!tbody) return;
  tbody.innerHTML = "";

  Object.keys(datos).forEach(area => {
    const info = datos[area];
    const tieneExcel = info && info.excel_exacto && info.excel_exacto.sheets && info.excel_exacto.sheets.length > 0;
    const cantSust = info && info.sustancias ? info.sustancias.length : 0;
    if (!tieneExcel && !cantSust) return;

    if (info.estatus === "Pendiente") pend++;
    if (info.estatus === "Aprobado") aprob++;
    if (info.estatus === "Con observaciones") obs++;

    const colorEstatus = info.estatus === "Aprobado"
      ? "#DCFCE7;color:#166534"
      : info.estatus === "Con observaciones"
        ? "#FEE2E2;color:#991B1B"
        : "#FEF3C7;color:#B45309";

    const detalleCant = cantSust > 0
      ? `${cantSust} reg.`
      : `${info.excel_exacto.sheets.length} hoja(s)`;

    tbody.innerHTML += `
      <tr>
        <td><strong>${_escSupervisor(area)}</strong></td>
        <td>📄 ${_escSupervisor(info.archivo)} (${detalleCant})</td>
        <td>${_escSupervisor(info.fecha)}</td>
        <td><span style="background:${colorEstatus}; padding:4px 12px; border-radius:12px; font-size:12px; font-weight:700;">${_escSupervisor(info.estatus)}</span></td>
        <td style="text-align:center;">
          <button type="button" class="boton" onclick="revisarEnSupervision('${area}')">👁️ Revisar</button>
          <button type="button" class="boton" onclick="guardarImagenEnPlataforma('${area}')">💾 Guardar</button>
          <button type="button" class="boton boton-rojo" onclick="eliminarArea('${area}')">🗑️ Eliminar</button>
        </td>
      </tr>
    `;
  });

  if (tbody.innerHTML === "") {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#64748B; padding:22px;">Aún no hay inventarios recibidos. Carga un archivo Excel desde cualquier departamento en la sección Áreas.</td></tr>`;
  }

  const elPend = document.getElementById("contPendientes");
  const elTotPend = document.getElementById("totalPendientesInicio");
  const elAprob = document.getElementById("contAprobados");
  const elObs = document.getElementById("contObservaciones");
  if (elPend) elPend.textContent = pend;
  if (elTotPend) elTotPend.textContent = pend;
  if (elAprob) elAprob.textContent = aprob;
  if (elObs) elObs.textContent = obs;

  if (areaActiva && typeof renderDetalleArea === "function") {
    renderDetalleArea();
  }
  _actualizarVisibilidadGuardados();
}

function eliminarArea(area) {
  if (!datos[area]) return;
  delete datos[area];
  const panel = document.getElementById("panelVisualInventario");
  if (panel) panel.style.display = "none";
  if (typeof guardarDatos === "function") guardarDatos();
  actualizarTodo();
}

function darVistoBueno() {
  if (!areaActiva || !datos[areaActiva]) return;
  datos[areaActiva].estatus = "Aprobado";
  datos[areaActiva].observaciones = "";
  if (typeof guardarDatos === "function") guardarDatos();
  revisarEnSupervision(areaActiva);
  actualizarTodo();
}

function abrirModalObservaciones() {
  if (!areaActiva || !datos[areaActiva]) return;
  const txt = document.getElementById("txtObservaciones");
  if (txt) txt.value = datos[areaActiva].observaciones || "";
  const modal = document.getElementById("modalObservaciones");
  if (modal) modal.style.display = "flex";
}

function cerrarModalObs() {
  const modal = document.getElementById("modalObservaciones");
  if (modal) modal.style.display = "none";
}

function guardarObservaciones() {
  if (!areaActiva || !datos[areaActiva]) return;
  const txt = document.getElementById("txtObservaciones");
  datos[areaActiva].estatus = "Con observaciones";
  datos[areaActiva].observaciones = txt ? txt.value.trim() : "";
  cerrarModalObs();
  if (typeof guardarDatos === "function") guardarDatos();
  revisarEnSupervision(areaActiva);
  actualizarTodo();
}

// Guarda la vista actual del inventario como imagen dentro de la plataforma (solo visible para supervisor)
function guardarImagenEnPlataforma(areaParam) {
  if (!window.supervisorAutenticado) {
    abrirModalLogin("supervision");
    return;
  }

  const area = areaParam || areaActiva;
  if (!area || !datos[area]) {
    alert("Selecciona o revisa primero un área en Supervisión Ambiental.");
    return;
  }

  if (areaActiva !== area && typeof revisarEnSupervision === "function") {
    revisarEnSupervision(area);
  }

  const stage = document.querySelector("#panelVisualInventario .excel-stage")
    || document.querySelector("#panelVisualInventario .tabla-visual-wrap");

  if (!stage) {
    alert("Abre primero la vista del inventario con Revisar para guardarlo como imagen.");
    return;
  }

  const rect = stage.getBoundingClientRect();
  const ancho = Math.max(320, Math.round(stage.scrollWidth || rect.width));
  const alto = Math.max(200, Math.round(stage.scrollHeight || rect.height));

  const clon = stage.cloneNode(true);
  clon.style.transform = "none";
  clon.style.position = "static";
  clon.style.width = `${ancho}px`;
  clon.style.height = `${alto}px`;

  const serializado = new XMLSerializer().serializeToString(clon);
  const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${ancho}px;height:${alto}px;background:#ffffff;">${serializado}</div>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;

  const img = new Image();
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = ancho;
      canvas.height = alto;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, ancho, alto);
      ctx.drawImage(img, 0, 0);

      const dataUrl = canvas.toDataURL("image/png");
      if (!Array.isArray(datos[area].capturasGuardadas)) {
        datos[area].capturasGuardadas = [];
      }

      datos[area].capturasGuardadas.unshift({
        id: "cap_" + Date.now(),
        area,
        estatus: datos[area].estatus || "Revisado",
        fecha: new Date().toLocaleString(),
        imagen: dataUrl,
      });

      if (typeof guardarDatos === "function") guardarDatos();
      _actualizarVisibilidadGuardados();
      alert(`Inventario de "${area}" guardado como imagen en el apartado de supervisión.`);
    } catch (err) {
      alert("No se pudo guardar la imagen visual: " + err.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  img.onerror = () => {
    URL.revokeObjectURL(url);
    alert("No se pudo convertir la vista a imagen porque hay recursos externos bloqueados.");
  };

  img.src = url;
}

function renderizarGaleriaSupervisor() {
  const sec = document.getElementById("apartadoGuardadosSupervisor");
  const gal = document.getElementById("galeriaGuardadosSupervisor");
  if (!sec || !gal) return;

  if (!window.supervisorAutenticado) {
    sec.style.display = "none";
    gal.innerHTML = "";
    return;
  }

  sec.style.display = "block";
  const area = areaActiva || Object.keys(datos || {}).find(k => Array.isArray(datos[k]?.capturasGuardadas) && datos[k].capturasGuardadas.length > 0);
  const lista = (area && datos[area] && Array.isArray(datos[area].capturasGuardadas))
    ? datos[area].capturasGuardadas
    : [];

  if (lista.length === 0) {
    gal.innerHTML = `<p style="color:#64748B; font-size:13px; margin:0;">Aún no hay inventarios guardados como imagen para esta área.</p>`;
    return;
  }

  gal.innerHTML = lista.map((item, idx) => `
    <div style="border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; padding:10px; display:flex; flex-direction:column; gap:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px;">
        <strong>${_escSupervisor(item.area)}</strong>
        <span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:10px; font-weight:700;">${_escSupervisor(item.estatus)}</span>
      </div>
      <div style="font-size:11px; color:#64748B;">${_escSupervisor(item.fecha)}</div>
      <img src="${item.imagen}" alt="Captura ${idx + 1}" style="width:100%; height:160px; object-fit:contain; border:1px solid #e2e8f0; border-radius:4px; background:#fff; cursor:pointer;" onclick="verCapturaSupervisor('${_escSupervisor(item.area)}', '${_escSupervisor(item.id)}')">
      <div style="display:flex; gap:6px; justify-content:flex-end;">
        <button type="button" class="boton" style="padding:4px 8px; font-size:12px;" onclick="verCapturaSupervisor('${_escSupervisor(item.area)}', '${_escSupervisor(item.id)}')">🔍 Ver</button>
        <button type="button" class="boton boton-rojo" style="padding:4px 8px; font-size:12px;" onclick="borrarCapturaSupervisor('${_escSupervisor(item.area)}', '${_escSupervisor(item.id)}')">🗑️</button>
      </div>
    </div>
  `).join("");
}

function verCapturaSupervisor(area, idCap) {
  if (!window.supervisorAutenticado || !area || !datos[area]) return;
  const cap = (datos[area].capturasGuardadas || []).find(x => x.id === idCap);
  if (!cap) return;
  const win = window.open("", "_blank");
  if (win) {
    win.document.write(`<html><title>${_escSupervisor(cap.area)}</title><body style="margin:0;background:#1e293b;display:flex;justify-content:center;align-items:center;min-height:100vh;"><img src="${cap.imagen}" style="max-width:98%;height:auto;background:#fff;"></body></html>`);
  }
}

function borrarCapturaSupervisor(area, idCap) {
  if (!window.supervisorAutenticado || !area || !datos[area]) return;
  datos[area].capturasGuardadas = (datos[area].capturasGuardadas || []).filter(x => x.id !== idCap);
  if (typeof guardarDatos === "function") guardarDatos();
  renderizarGaleriaSupervisor();
}

window.addEventListener("DOMContentLoaded", () => {
  verificarSesionSupervisor();
  actualizarTodo();

  const passInput = document.getElementById("txtPasswordSupervisor");
  if (passInput) {
    passInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") autenticarSupervisor();
    });
  }
});
function _escSupervisorImg(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function _asegurarContenedorGuardados() {
  let sec = document.getElementById("apartadoGuardadosSupervisor");
  if (!sec) {
    const pagSup = document.getElementById("supervision");
    if (!pagSup) return null;
    sec = document.createElement("div");
    sec.id = "apartadoGuardadosSupervisor";
    sec.style.cssText = "display:none; margin-top:20px; padding:16px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;";
    sec.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
        <h3 style="margin:0; color:#0f172a;">🖼️ Inventarios Guardados en Plataforma (Solo Supervisor)</h3>
        <span style="font-size:12px; color:#475569;">Vista guardada tal como se revisó</span>
      </div>
      <div id="galeriaGuardadosSupervisor" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:14px;"></div>
    `;
    pagSup.appendChild(sec);
  }
  return sec;
}

function _actualizarVisibilidadGuardados() {
  const sec = _asegurarContenedorGuardados();
  const gal = document.getElementById("galeriaGuardadosSupervisor");
  if (!sec || !gal) return;

  if (!window.supervisorAutenticado) {
    sec.style.display = "none";
    gal.innerHTML = "";
    return;
  }

  sec.style.display = "block";
  renderizarGaleriaSupervisor();
}

async function guardarImagenEnPlataforma(areaParam) {
  if (!window.supervisorAutenticado) {
    if (typeof abrirModalLogin === "function") abrirModalLogin("supervision");
    return;
  }

  const area = areaParam || areaActiva;
  if (!area || !datos[area]) {
    alert("Selecciona o revisa primero un área en Supervisión Ambiental.");
    return;
  }

  if (areaActiva !== area && typeof revisarEnSupervision === "function") {
    revisarEnSupervision(area);
  }

  const panelVisual = document.getElementById("panelVisualInventario");
  const vistaObjetivo = (panelVisual && panelVisual.style.display !== "none")
    ? panelVisual
    : (document.querySelector("#panelVisualInventario .excel-stage")
      || document.querySelector("#panelVisualInventario .tabla-visual-wrap"));

  if (!vistaObjetivo) {
    alert("Abre primero el área con Revisar para ver su inventario en Supervisión Ambiental.");
    return;
  }

  const rect = vistaObjetivo.getBoundingClientRect();
  const ancho = Math.max(320, Math.round(vistaObjetivo.scrollWidth || rect.width));
  const alto = Math.max(200, Math.round(vistaObjetivo.scrollHeight || rect.height));
  const htmlExacto = vistaObjetivo.outerHTML;

  let imagenData = null;
  try {
    const clon = vistaObjetivo.cloneNode(true);
    clon.style.margin = "0";
    clon.style.maxWidth = "none";
    const serializado = new XMLSerializer().serializeToString(clon);
    const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${ancho}px;height:${alto}px;background:#ffffff;">${serializado}</div>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    imagenData = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = ancho;
          canvas.height = alto;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, ancho, alto);
          ctx.drawImage(img, 0, 0);
          const png = canvas.toDataURL("image/png");
          URL.revokeObjectURL(url);
          resolve(png);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas bloqueado"));
      };
      img.src = url;
    });
  } catch (e) {
    imagenData = null;
  }

  if (!Array.isArray(datos[area].capturasGuardadas)) {
    datos[area].capturasGuardadas = [];
  }

  datos[area].capturasGuardadas.unshift({
    id: "cap_" + Date.now(),
    area,
    estatus: datos[area].estatus || "Revisado",
    fecha: new Date().toLocaleString(),
    imagen: imagenData,
    htmlExacto,
  });

  try {
    if (typeof guardarDatos === "function") guardarDatos();
  } catch (e) {}

  _actualizarVisibilidadGuardados();
  alert(`Se guardó el inventario de "${area}" en el apartado de Supervisión Ambiental.`);
}

function renderizarGaleriaSupervisor() {
  const sec = document.getElementById("apartadoGuardadosSupervisor");
  const gal = document.getElementById("galeriaGuardadosSupervisor");
  if (!sec || !gal) return;

  if (!window.supervisorAutenticado) {
    sec.style.display = "none";
    gal.innerHTML = "";
    return;
  }

  sec.style.display = "block";
  const area = areaActiva || Object.keys(datos || {}).find(k => Array.isArray(datos[k]?.capturasGuardadas) && datos[k].capturasGuardadas.length > 0);
  const lista = (area && datos[area] && Array.isArray(datos[area].capturasGuardadas))
    ? datos[area].capturasGuardadas
    : [];

  if (lista.length === 0) {
    gal.innerHTML = `<p style="color:#64748B; font-size:13px; margin:0;">Aún no hay inventarios guardados en este apartado para el supervisor.</p>`;
    return;
  }

  gal.innerHTML = lista.map((item, idx) => {
    const miniatura = item.imagen
      ? `<img src="${item.imagen}" alt="Inventario guardado ${idx + 1}" style="width:100%; height:170px; object-fit:contain; border:1px solid #e2e8f0; border-radius:4px; background:#fff; cursor:pointer;" onclick="verCapturaSupervisor('${_escSupervisorImg(item.area)}', '${_escSupervisorImg(item.id)}')">`
      : `<div style="width:100%; height:170px; overflow:auto; border:1px solid #e2e8f0; border-radius:4px; background:#fff; padding:6px; font-size:10px; cursor:pointer;" onclick="verCapturaSupervisor('${_escSupervisorImg(item.area)}', '${_escSupervisorImg(item.id)}')">${item.htmlExacto || ""}</div>`;

    return `
      <div style="border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; padding:10px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px;">
          <strong>${_escSupervisorImg(item.area)}</strong>
          <span style="background:#dcfce7; color:#166534; padding:2px 8px; border-radius:10px; font-weight:700;">${_escSupervisorImg(item.estatus)}</span>
        </div>
        <div style="font-size:11px; color:#64748B;">${_escSupervisorImg(item.fecha)}</div>
        ${miniatura}
        <div style="display:flex; gap:6px; justify-content:flex-end;">
          <button type="button" class="boton" style="padding:4px 8px; font-size:12px;" onclick="verCapturaSupervisor('${_escSupervisorImg(item.area)}', '${_escSupervisorImg(item.id)}')">🔍 Ver completo</button>
          <button type="button" class="boton boton-rojo" style="padding:4px 8px; font-size:12px;" onclick="borrarCapturaSupervisor('${_escSupervisorImg(item.area)}', '${_escSupervisorImg(item.id)}')">🗑️</button>
        </div>
      </div>
    `;
  }).join("");
}

function verCapturaSupervisor(area, idCap) {
  if (!window.supervisorAutenticado || !area || !datos[area]) return;
  const cap = (datos[area].capturasGuardadas || []).find(x => x.id === idCap);
  if (!cap) return;
  const win = window.open("", "_blank");
  if (win) {
    const vista = cap.imagen
      ? `<img src="${cap.imagen}" style="max-width:98%;height:auto;background:#fff;">`
      : `<div style="background:#fff;padding:16px;border-radius:8px;max-width:96vw;overflow:auto;">${cap.htmlExacto || ""}</div>`;
    win.document.write(`<html><title>${_escSupervisorImg(cap.area)}</title><body style="margin:0;background:#1e293b;display:flex;justify-content:center;align-items:flex-start;padding:16px;min-height:100vh;">${vista}</body></html>`);
  }
}

function borrarCapturaSupervisor(area, idCap) {
  if (!window.supervisorAutenticado || !area || !datos[area]) return;
  datos[area].capturasGuardadas = (datos[area].capturasGuardadas || []).filter(x => x.id !== idCap);
  try {
    if (typeof guardarDatos === "function") guardarDatos();
  } catch (e) {}
  renderizarGaleriaSupervisor();
}

// Conecta el apartado de guardados al estado del supervisor sin tocar tus funciones base
(function conectarGuardadosSupervisor() {
  const envolver = () => {
    if (typeof window._actualizarBadgeSupervisor === "function" && !window._badgeGuardadosEnvuelto) {
      const origBadge = window._actualizarBadgeSupervisor;
      window._badgeGuardadosEnvuelto = true;
      window._actualizarBadgeSupervisor = function () {
        const r = origBadge.apply(this, arguments);
        _actualizarVisibilidadGuardados();
        return r;
      };
    }
    if (typeof window.actualizarTodo === "function" && !window._todoGuardadosEnvuelto) {
      const origTodo = window.actualizarTodo;
      window._todoGuardadosEnvuelto = true;
      window.actualizarTodo = function () {
        const r = origTodo.apply(this, arguments);
        _actualizarVisibilidadGuardados();
        return r;
      };
    }
  };
  envolver();
  window.addEventListener("DOMContentLoaded", envolver);
  setTimeout(envolver, 250);
})();