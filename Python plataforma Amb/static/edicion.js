function abrirModalNuevaSustancia() {
  document.getElementById("editIndex").value = "-1";
  document.getElementById("modalTitulo").textContent = "➕ Agregar Sustancia Química";
  document.getElementById("editNombre").value = "";
  document.getElementById("editUbicacion").value = "";
  document.getElementById("editMin").value = "5 L";
  document.getElementById("editMax").value = "20 L";
  document.getElementById("editConsumo").value = "1 L";
  document.getElementById("editClase").value = "";
  document.getElementById("modalEditar").style.display = "flex";
}

function editarSustancia(i) {
  const s = datos[areaActiva].sustancias[i];
  document.getElementById("editIndex").value = i;
  document.getElementById("modalTitulo").textContent = "✏️ Editar Sustancia Química";
  document.getElementById("editNombre").value = s.nombre;
  document.getElementById("editUbicacion").value = s.ubicacion;
  document.getElementById("editMin").value = s.min;
  document.getElementById("editMax").value = s.max;
  document.getElementById("editConsumo").value = s.consumo;
  document.getElementById("editClase").value = s.clase;
  document.getElementById("editPictograma").value = s.pictograma;
  document.getElementById("editPalabra").value = s.palabra;
  document.getElementById("modalEditar").style.display = "flex";
}

function guardarSustancia() {
  if (!areaActiva) return;
  const idx = parseInt(document.getElementById("editIndex").value);
  const nueva = {
    nombre: document.getElementById("editNombre").value || "Sustancia sin nombre",
    ubicacion: document.getElementById("editUbicacion").value || "Planta",
    min: document.getElementById("editMin").value,
    max: document.getElementById("editMax").value,
    consumo: document.getElementById("editConsumo").value,
    clase: document.getElementById("editClase").value || "General",
    pictograma: document.getElementById("editPictograma").value,
    palabra: document.getElementById("editPalabra").value
  };
  if (idx >= 0) datos[areaActiva].sustancias[idx] = nueva;
  else datos[areaActiva].sustancias.push(nueva);

  cerrarModal();
  guardarDatos();
  if (document.getElementById("panelVisualInventario").style.display === "block") {
    revisarEnSupervision(areaActiva);
  }
}

function borrarSustancia(i) {
  if (!areaActiva) return;
  datos[areaActiva].sustancias.splice(i, 1);
  guardarDatos();
}

function cerrarModal() { document.getElementById("modalEditar").style.display = "none"; }
function abrirModalLogin() { document.getElementById("modalLoginSupervisor").style.display = "flex"; }
function cerrarModalLogin() { document.getElementById("modalLoginSupervisor").style.display = "none"; }

function autenticarSupervisor() {
  const correo = document.getElementById("txtCorreoSupervisor").value.trim();
  if (!correo) return;
  document.getElementById("lblCorreoSupervisor").textContent = correo;
  document.getElementById("infoSupervisorActivo").style.display = "flex";
  document.getElementById("btnIngresarSupervisor").style.display = "none";
  cerrarModalLogin();
}

function cerrarSesionSupervisor() {
  document.getElementById("infoSupervisorActivo").style.display = "none";
  document.getElementById("btnIngresarSupervisor").style.display = "inline-block";
}