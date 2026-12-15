function mostrarPagina(id, btn) {
  document.querySelectorAll(".pagina").forEach(p => p.classList.remove("visible"));
  document.getElementById(id).classList.add("visible");
  document.querySelectorAll(".nav-boton").forEach(b => b.classList.remove("activo"));
  if (btn) btn.classList.add("activo");
  actualizarTodo();
}

function renderizarAreas() {
  const grid = document.getElementById("gridAreas");
  if (!grid) return;

  grid.innerHTML = AREAS.map(a => {
    const reg = datos[a.id];
    const cant = reg ? reg.sustancias.length : 0;
    const badge = cant > 0
      ? `<div class="badge-pendiente">⏳ ${reg.estatus} (${cant} reg.)</div>`
      : `<p>Inventario químico oficial</p>`;

    const vistaIcono = a.icono.startsWith("/static/")
      ? `<img src="${a.icono}" alt="${a.id}" style="width:48px; height:48px; object-fit:contain;">`
      : a.icono;

    return `
      <div class="tarjeta tarjeta-area">
        <div class="icono">${vistaIcono}</div>
        <h3>${a.id}</h3>
        ${badge}
        <button type="button" class="boton" onclick="entrarArea('${a.id}')">Entrar a ${a.id}</button>
      </div>
    `;
  }).join("");
}

function entrarArea(id) {
  areaActiva = id;
  if (!datos[id]) {
    datos[id] = {
      archivo: `Inventario_${id}.xlsx`,
      fecha: new Date().toLocaleDateString("es-MX"),
      estatus: "Pendiente",
      observaciones: "",
      sustancias: []
    };
  }
  mostrarPagina("detalleArea");
}