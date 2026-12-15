function _escHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pintarPictogramasExcel(s) {
  if (s.pictograma_imgs && s.pictograma_imgs.length > 0) {
    return `<div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">` +
      s.pictograma_imgs
        .map(src => `<img src="${src}" alt="Pictograma SGA" style="width:46px; height:46px; object-fit:contain; border-radius:4px; padding:2px;">`)
        .join("") +
      `</div>`;
  }
  if (s.pictograma_img) {
    return `<img src="${s.pictograma_img}" alt="Pictograma SGA" style="width:46px; height:46px; object-fit:contain; display:block; margin:auto;">`;
  }
  return _escHtml(s.pictograma || "");
}

function renderizarLogosMembrete(info, idIzq, idDer) {
  const izq = document.getElementById(idIzq);
  const der = document.getElementById(idDer);
  if (!izq || !der) return;

  // Sin position: sticky para que los logos no se desplacen de su lugar
  [izq, der].forEach(el => {
    el.style.display = "flex";
    el.style.alignItems = "center";
    el.style.flexShrink = "0";
    el.style.position = "";
    el.style.left = "";
    el.style.right = "";
    el.style.zIndex = "";
  });

  const logos = (info && Array.isArray(info.logos)) ? info.logos.filter(Boolean) : [];

  if (logos.length > 0) {
    izq.style.justifyContent = "flex-start";
    izq.innerHTML = `<img src="${logos[0]}" alt="Logo 1" style="width:auto; max-width:170px; height:46px; padding:3px 6px; border-radius:6px; object-fit:contain; flex-shrink:0;">`;
  } else {
    izq.innerHTML = "";
  }

  if (logos.length > 1) {
    der.style.justifyContent = "flex-end";
    der.innerHTML = `<img src="${logos[1]}" alt="Logo 2" style="width:auto; max-width:170px; height:52px; padding:3px; border-radius:6px; object-fit:contain; flex-shrink:0;">`;
  } else {
    der.innerHTML = "";
  }
}

function _construirTablaHoja(sheet) {
  const visibleCols = sheet.visible_cols && sheet.visible_cols.length
    ? sheet.visible_cols
    : (sheet.col_widths || []).map((_, idx) => idx + 1);

  const colHtml = (sheet.col_widths || [])
    .map(w => `<col style="width:${Math.max(w, 52)}px; min-width:${Math.max(w, 52)}px;">`)
    .join("");

  const rulerTds = visibleCols
    .map(c => `<td data-ruler-c="${c}" style="padding:0; margin:0; border:none; height:0; font-size:0; line-height:0;"></td>`)
    .join("");

  const rowsHtml = (sheet.rows || []).map(fila => {
    const tds = (fila.cells || []).map(celda => {
      const attrs = [];
      if (celda.rowspan > 1) attrs.push(`rowspan="${celda.rowspan}"`);
      if (celda.colspan > 1) attrs.push(`colspan="${celda.colspan}"`);

      // Sin rayas de cuadrícula extra: solo respeta bordes explícitos de la celda si existen
      const estilos = [
        `border-top:${celda.bt || "none"}`,
        `border-bottom:${celda.bb || "none"}`,
        `border-left:${celda.bl || "none"}`,
        `border-right:${celda.br || "none"}`,
        "padding:4px 6px",
        `vertical-align:${celda.valign || "middle"}`,
        `text-align:${celda.align || "left"}`,
        `font-size:${celda.size || 12}px`,
        "line-height:1.3",
        "box-sizing:border-box",
      ];
      if (celda.bg) estilos.push(`background-color:${celda.bg}`);
      if (celda.color) estilos.push(`color:${celda.color}`);
      if (celda.bold) estilos.push("font-weight:700");

      const textoHtml = celda.value
        ? `<div style="white-space:pre-wrap;">${_escHtml(celda.value)}</div>`
        : "";

      let imgsHtml = "";
      if (celda.images && celda.images.length > 0) {
        const items = celda.images.map(im => {
          const w = Math.min(Math.max(im.width_px || 42, 30), 58);
          const h = Math.min(Math.max(im.height_px || 42, 30), 58);
          return `<img src="${im.data_url}" alt="${_escHtml(im.filename || "Imagen")}" style="width:${w}px; height:${h}px; object-fit:contain; object-position:center; background:transparent; display:block; margin:auto;">`;
        }).join("");
        imgsHtml = `<div style="display:flex; flex-wrap:wrap; gap:4px; justify-content:center; align-items:center; width:100%; margin-top:${celda.value ? "4px" : "0"};">${items}</div>`;
      }

      return `<td ${attrs.join(" ")} style="${estilos.join(";")}">${textoHtml}${imgsHtml}</td>`;
    }).join("");

    return `<tr data-row-r="${fila.row_num}" style="height:${fila.height_px || 24}px;">${tds}</tr>`;
  }).join("");

  return `
    <div class="excel-scale-wrapper" style="position:relative; display:inline-block;">
      <div class="excel-stage" style="position:relative; display:inline-block; min-width:100%; transform-origin:top left;">
        <table class="tabla-excel-exacta" style="border-collapse:collapse; width:max-content; min-width:100%; background:#ffffff; border:none;">
          <colgroup>${colHtml}</colgroup>
          <tbody>
            <tr class="excel-col-ruler" style="height:0; line-height:0; visibility:hidden;">${rulerTds}</tr>
            ${rowsHtml}
          </tbody>
        </table>
        <div class="excel-overlays" style="position:absolute; inset:0; pointer-events:none;"></div>
      </div>
    </div>
  `;
}

function _posicionarOverlays(stageEl, overlayImgs) {
  if (!stageEl || !overlayImgs || overlayImgs.length === 0) return;
  const ovCont = stageEl.querySelector(".excel-overlays");
  if (!ovCont) return;

  const rulerTds = Array.from(stageEl.querySelectorAll("td[data-ruler-c]"));
  const rowTrs = Array.from(stageEl.querySelectorAll("tr[data-row-r]"));
  if (!rulerTds.length || !rowTrs.length) return;

  const findCol = (c) => rulerTds.find(td => Number(td.dataset.rulerC) >= c) || rulerTds[rulerTds.length - 1];
  const findRow = (r) => rowTrs.find(tr => Number(tr.dataset.rowR) >= r) || rowTrs[rowTrs.length - 1];

  const baseW = stageEl.offsetWidth;
  const baseH = stageEl.offsetHeight;
  if (!baseW || !baseH) return;

  const rect = stageEl.getBoundingClientRect();
  const scaleX = rect.width / baseW || 1;
  const scaleY = rect.height / baseH || 1;

  ovCont.innerHTML = "";
  overlayImgs.forEach(im => {
    const c1El = findCol(im.from_col);
    const r1El = findRow(im.from_row);
    if (!c1El || !r1El) return;

    const c1Rect = c1El.getBoundingClientRect();
    const r1Rect = r1El.getBoundingClientRect();

    const cellLeft = (c1Rect.left - rect.left) / scaleX;
    const cellTop = (r1Rect.top - rect.top) / scaleY;
    const cellW = c1Rect.width / scaleX;
    const cellH = r1Rect.height / scaleY;

    let boxW = cellW;
    let boxH = cellH;

    if (im.anchor_type === "two" && im.to_col && im.to_row) {
      const c2El = findCol(im.to_col);
      const r2El = findRow(im.to_row);
      if (c2El && r2El) {
        const c2Rect = c2El.getBoundingClientRect();
        const r2Rect = r2El.getBoundingClientRect();
        boxW = Math.max(cellW, ((c2Rect.right - rect.left) / scaleX) - cellLeft);
        boxH = Math.max(cellH, ((r2Rect.bottom - rect.top) / scaleY) - cellTop);
      }
    }

    const size = Math.max(24, Math.min(boxW - 4, boxH - 4, im.width_px || 44, im.height_px || 44));
    const left = cellLeft + Math.max(0, (boxW - size) / 2);
    const top = cellTop + Math.max(0, (boxH - size) / 2);

    const img = document.createElement("img");
    img.src = im.data_url;
    img.alt = im.filename || "Imagen";
    img.style.cssText = `position:absolute; left:${left}px; top:${top}px; width:${size}px; height:${size}px; padding:2px; box-sizing:border-box; object-fit:contain; object-position:center center; pointer-events:none;`;
    ovCont.appendChild(img);
  });
}

function _aplicarEscalaExcel(hojaDiv, scaleVal, overlayImgs) {
  const wrapper = hojaDiv.querySelector(".excel-scale-wrapper");
  const stage = hojaDiv.querySelector(".excel-stage");
  if (!wrapper || !stage) return;

  stage.style.transform = `scale(${scaleVal})`;
  wrapper.style.width = `${Math.ceil(stage.offsetWidth * scaleVal)}px`;
  wrapper.style.height = `${Math.ceil(stage.offsetHeight * scaleVal)}px`;

  requestAnimationFrame(() => _posicionarOverlays(stage, overlayImgs || []));
}

function renderizarExcelExactoEnWrap(panel, info) {
  const wrap = panel ? panel.querySelector(".tabla-visual-wrap") : null;
  if (!wrap) return false;

  const mainEl = panel.closest("main");
  if (mainEl) {
    mainEl.style.minWidth = "0";
    mainEl.style.maxWidth = "100%";
  }
  panel.style.minWidth = "0";
  panel.style.maxWidth = "100%";
  wrap.style.minWidth = "0";
  wrap.style.maxWidth = "100%";
  wrap.style.overflowX = "hidden";

  const tablaFija = wrap.querySelector("table.tabla-excel-oficial");
  let cont = wrap.querySelector(".excel-exacto-container");

  const sheets = (info && info.excel_exacto && info.excel_exacto.sheets) ? info.excel_exacto.sheets : [];
  if (sheets.length === 0) {
    if (cont) cont.style.display = "none";
    if (tablaFija) tablaFija.style.display = "";
    return false;
  }

  if (tablaFija) tablaFija.style.display = "none";
  if (!cont) {
    cont = document.createElement("div");
    cont.className = "excel-exacto-container";
    wrap.appendChild(cont);
  }
  cont.style.display = "block";
  cont.style.maxWidth = "100%";

  let activeIdx = 0;
  let currentZoom = 0.85;

  const tabsHtml = sheets.length > 1
    ? sheets.map((sh, i) => `
        <button type="button" class="boton tab-hoja-excel" data-idx="${i}"
          style="padding:6px 12px; font-size:12px; background:${i === 0 ? "#0F5132" : "#E2E8F0"}; color:${i === 0 ? "#FFFFFF" : "#1E293B"};">
          📄 ${_escHtml(sh.name)}
        </button>
      `).join("")
    : "";

  const controlesHtml = `
    <div style="display:flex; gap:6px; align-items:center; margin-left:auto; flex-wrap:wrap;">
      <button type="button" class="boton btn-scroll-izq" title="Recorrer a la izquierda" style="padding:4px 10px; font-size:12px; background:#334155; color:#FFFFFF;">◀</button>
      <button type="button" class="boton btn-scroll-der" title="Recorrer a la derecha" style="padding:4px 10px; font-size:12px; background:#334155; color:#FFFFFF;">▶</button>
      <span style="font-size:12px; color:#475569; font-weight:700; margin-left:6px;">Vista:</span>
      <button type="button" class="boton btn-zoom-excel" data-z="0.7" style="padding:4px 10px; font-size:12px; background:#E2E8F0; color:#1E293B;">70%</button>
      <button type="button" class="boton btn-zoom-excel" data-z="0.85" style="padding:4px 10px; font-size:12px; background:#0F5132; color:#FFFFFF;">85%</button>
      <button type="button" class="boton btn-zoom-excel" data-z="1" style="padding:4px 10px; font-size:12px; background:#E2E8F0; color:#1E293B;">100%</button>
    </div>
  `;

  cont.innerHTML = `
    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:10px;">
      ${tabsHtml}
      ${controlesHtml}
    </div>
    <div class="excel-scroll-box" style="overflow-x:auto; overflow-y:visible; width:100%; max-width:100%; border:none; border-radius:6px; background:#fff; padding-bottom:4px;">
      <div class="excel-hoja-activa"></div>
    </div>
  `;

  const scrollBox = cont.querySelector(".excel-scroll-box");
  const hojaDiv = cont.querySelector(".excel-hoja-activa");

  cont.querySelector(".btn-scroll-izq").addEventListener("click", () => {
    scrollBox.scrollBy({ left: -320, behavior: "smooth" });
  });
  cont.querySelector(".btn-scroll-der").addEventListener("click", () => {
    scrollBox.scrollBy({ left: 320, behavior: "smooth" });
  });

  const pintarHoja = () => {
    const sh = sheets[activeIdx];
    hojaDiv.innerHTML = _construirTablaHoja(sh);
    _aplicarEscalaExcel(hojaDiv, currentZoom, sh.overlay_images || []);
    setTimeout(() => _aplicarEscalaExcel(hojaDiv, currentZoom, sh.overlay_images || []), 120);
  };

  pintarHoja();

  cont.querySelectorAll(".tab-hoja-excel").forEach(btn => {
    btn.addEventListener("click", () => {
      activeIdx = Number(btn.dataset.idx);
      cont.querySelectorAll(".tab-hoja-excel").forEach((b, j) => {
        b.style.background = j === activeIdx ? "#0F5132" : "#E2E8F0";
        b.style.color = j === activeIdx ? "#FFFFFF" : "#1E293B";
      });
      scrollBox.scrollLeft = 0;
      pintarHoja();
    });
  });

  cont.querySelectorAll(".btn-zoom-excel").forEach(btn => {
    btn.addEventListener("click", () => {
      currentZoom = Number(btn.dataset.z);
      cont.querySelectorAll(".btn-zoom-excel").forEach(b => {
        const activo = Number(b.dataset.z) === currentZoom;
        b.style.background = activo ? "#0F5132" : "#E2E8F0";
        b.style.color = activo ? "#FFFFFF" : "#1E293B";
      });
      _aplicarEscalaExcel(hojaDiv, currentZoom, sheets[activeIdx].overlay_images || []);
    });
  });

  return true;
}

function renderDetalleArea() {
  if (!areaActiva || !datos[areaActiva]) return;
  const info = datos[areaActiva];

  document.getElementById("tituloDetalleArea").textContent = `🏢 ${areaActiva}`;
  document.getElementById("metaAreaDetalle").textContent = areaActiva;
  document.getElementById("metaArchivoDetalle").textContent = info.archivo;
  document.getElementById("metaFechaDetalle").textContent = info.fecha;

  renderizarLogosMembrete(info, "contenedorLogoIzqArea", "contenedorLogoDerArea");

  const avisoObs = document.getElementById("avisoObservacionesArea");
  if (avisoObs) avisoObs.style.display = info.estatus === "Con observaciones" ? "block" : "none";

  const msgObs = document.getElementById("mensajeObservacionesArea");
  if (msgObs) msgObs.textContent = info.observaciones || "";

  const avisoApr = document.getElementById("avisoAprobadoArea");
  if (avisoApr) avisoApr.style.display = info.estatus === "Aprobado" ? "block" : "none";

  const btnReenviar = document.getElementById("btnReenviarArea");
  if (btnReenviar) {
    btnReenviar.style.display = info.estatus === "Con observaciones" ? "inline-block" : "none";
  }

  const tieneExcel = info.excel_exacto && info.excel_exacto.sheets && info.excel_exacto.sheets.length > 0;
  const tieneDatos = tieneExcel || (info.sustancias && info.sustancias.length > 0);

  const panelTabla = document.getElementById("panelTablaArea");
  if (panelTabla) {
    panelTabla.style.setProperty("display", tieneDatos ? "block" : "none", "important");
  }

  if (renderizarExcelExactoEnWrap(panelTabla, info)) {
    return;
  }

  const tbody = document.getElementById("tablaSustanciasArea");
  if (!tbody) return;

  tbody.innerHTML = (info.sustancias || []).map((s, i) => `
    <tr>
      <td><strong>${_escHtml(s.nombre)}</strong></td>
      <td>${_escHtml(s.ubicacion)}</td>
      <td>${_escHtml(s.min)}</td>
      <td>${_escHtml(s.max)}</td>
      <td>${_escHtml(s.consumo)}</td>
      <td>${_escHtml(s.clase)}</td>
      <td>${pintarPictogramasExcel(s)}</td>
      <td>${_escHtml(s.palabra)}</td>
      <td>
        <button type="button" class="boton" onclick="editarSustancia(${i})">✏️</button>
        <button type="button" class="boton boton-rojo" onclick="borrarSustancia(${i})">🗑️</button>
      </td>
    </tr>
  `).join("");
}

function revisarEnSupervision(area) {
  if (!window.supervisorAutenticado) {
    if (typeof abrirModalLogin === "function") abrirModalLogin("supervision");
    return;
  }
  areaActiva = area;
  const info = datos[area];
  if (!info) return;

  const panel = document.getElementById("panelVisualInventario");
  if (panel) panel.style.display = "block";

  document.getElementById("metaArea").textContent = area;
  document.getElementById("metaFecha").textContent = info.fecha;

  renderizarLogosMembrete(info, "contenedorLogoIzqSup", "contenedorLogoDerSup");

  const badge = document.getElementById("badgeEstatusVisual");
  if (badge) {
    badge.textContent = info.estatus;
    badge.style.background = info.estatus === "Aprobado" ? "#DCFCE7" : info.estatus === "Con observaciones" ? "#FEE2E2" : "#FEF3C7";
    badge.style.color = info.estatus === "Aprobado" ? "#166534" : info.estatus === "Con observaciones" ? "#991B1B" : "#B45309";
  }

  if (renderizarExcelExactoEnWrap(panel, info)) {
    return;
  }

  const cuerpo = document.getElementById("cuerpoTablaExcelOficial");
  if (!cuerpo) return;

  cuerpo.innerHTML = (info.sustancias || []).map((s, i) => `
    <tr>
      <td>${_escHtml(area)}</td>
      <td><strong>${_escHtml(s.nombre)}</strong></td>
      <td>${_escHtml(s.ubicacion)}</td>
      <td>${_escHtml(s.min)}</td>
      <td>${_escHtml(s.max)}</td>
      <td>${_escHtml(s.consumo)}</td>
      <td>${_escHtml(s.clase)}</td>
      <td>${pintarPictogramasExcel(s)}</td>
      <td>${_escHtml(s.palabra)}</td>
      <td>${_escHtml(s.hds_epp || "Sí / Sí")}</td>
      <td><button type="button" class="boton" onclick="editarSustancia(${i})">✏️</button></td>
    </tr>
  `).join("");
}