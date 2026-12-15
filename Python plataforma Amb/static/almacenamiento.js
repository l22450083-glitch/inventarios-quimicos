const AREAS = [
  { id: "PEOPLE", icono: "👥" },
  { id: "MEDIO AMBIENTE", icono: "🌿" },
  { id: "INGENIERIA", icono: "⚙️" },
  { id: "ENVASADO", icono: "📦" },
  { id: "COCIMIENTOS", icono: "🍺" },
  { id: "MNE", icono: "⚡" },
  { id: "SYE", icono: "🔧" },
  { id: "CALIDAD", icono: "🔍" },
  { id: "LOGISTICA", icono: "🚚" },
  { id: "LABORATORIO CENTRAL", icono: "🧪" },
  { id: "SERVICIO MEDICO", icono: "🩺" },
  { id: "SST", icono: "🦺" },
  { id: "TAG", icono: "💧" }
];

// Inicia limpio en 0 sin inventarios precargados
let datos = JSON.parse(localStorage.getItem("plataforma_modelo_limpia")) || {};
let areaActiva = null;

function guardarDatos() {
  localStorage.setItem("plataforma_modelo_limpia", JSON.stringify(datos));
  actualizarTodo();
}