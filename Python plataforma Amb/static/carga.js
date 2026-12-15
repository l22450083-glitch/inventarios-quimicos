async function subirExcelAlServidor(file) {
  const formData = new FormData();
  formData.append("archivo", file);

  const resp = await fetch("/api/leer-excel", {
    method: "POST",
    body: formData,
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data.error || "Error procesando el Excel");
  }
  return data;
}

async function cargarExcelEnArea(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  if (!file) return;

  if (!areaActiva) {
    alert("Selecciona primero un área.");
    input.value = "";
    return;
  }

  try {
    const resultado = await subirExcelAlServidor(file);
    const prev = datos[areaActiva] || {};

    datos[areaActiva] = {
      archivo: resultado.filename || file.name,
      fecha: new Date().toLocaleDateString("es-MX"),
      estatus: "Pendiente",
      observaciones: prev.observaciones || "",
      logos: prev.logos || [],
      sustancias: resultado.sustancias || [],
      excel_exacto: {
        sheets: resultado.sheets || []
      }
    };

    guardarDatos();
    renderDetalleArea();
  } catch (err) {
    console.error("Error al cargar Excel:", err);
    alert("No se pudo cargar el Excel: " + err.message);
  } finally {
    input.value = "";
  }
}