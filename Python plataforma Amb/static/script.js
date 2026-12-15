
/* =====================================================
   PLATAFORMA AMBIENTAL
   ARCHIVO: script.js
   MÓDULO 1: FUNCIONES BÁSICAS
   ===================================================== */


/* =====================================================
   1. CONFIGURACIÓN GENERAL
   ===================================================== */

// Nombre de la plataforma
const CONFIGURACION = {
    nombre: "Plataforma Ambiental",
    empresa: "Grupo Modelo",
    planta: "Planta Zacatecas",
    version: "1.0.0"
};

// Áreas registradas en la plataforma
const AREAS_EMPRESA = [
    "Medio Ambiente",
    "Ingeniería",
    "Envasado",
    "Cocimientos",
    "Calidad",
    "Logística",
    "Laboratorio Central",
    "Servicio M",
    "SST",
    "TAG",
    "MNE",
    "SYE",
    "People"
];


/* =====================================================
   2. VARIABLES GENERALES
   ===================================================== */

// Área actualmente seleccionada
let areaSeleccionada = null;

// Usuario que utiliza la plataforma
let usuarioActual = null;

// Rol del usuario
let rolActual = null;

// Estado general de la plataforma
let plataformaActiva = true;


/* =====================================================
   3. INICIALIZAR LA PLATAFORMA
   ===================================================== */

function inicializarPlataforma() {

    console.log("================================");
    console.log("PLATAFORMA AMBIENTAL");
    console.log("================================");

    console.log("Empresa:", CONFIGURACION.empresa);
    console.log("Planta:", CONFIGURACION.planta);
    console.log("Versión:", CONFIGURACION.version);

    actualizarFecha();

    cargarAreas();

    console.log("Plataforma iniciada correctamente.");

}


/* =====================================================
   4. MOSTRAR FECHA ACTUAL
   ===================================================== */

function actualizarFecha() {

    const elementoFecha = document.getElementById("fechaActual");

    if (!elementoFecha) return;

    const fecha = new Date();

    elementoFecha.textContent = fecha.toLocaleDateString(
        "es-MX",
        {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        }
    );

}


/* =====================================================
   5. CARGAR ÁREAS DE LA EMPRESA
   ===================================================== */

function cargarAreas() {

    const contenedor = document.getElementById("listaAreas");

    if (!contenedor) return;

    contenedor.innerHTML = "";

    AREAS_EMPRESA.forEach(area => {

        const elemento = document.createElement("button");

        elemento.type = "button";
        elemento.textContent = area;
        elemento.className = "boton-area";

        elemento.addEventListener("click", () => {
            seleccionarArea(area);
        });

        contenedor.appendChild(elemento);

    });

}


/* =====================================================
   6. SELECCIONAR ÁREA
   ===================================================== */

function seleccionarArea(area) {

    if (!AREAS_EMPRESA.includes(area)) {

        console.error("El área seleccionada no existe.");

        return;

    }

    areaSeleccionada = area;

    console.log("Área seleccionada:", area);

    const titulo = document.getElementById("nombreArea");

    if (titulo) {

        titulo.textContent = "Departamento: " + area;

    }

    // Notificar al módulo de inventarios
    document.dispatchEvent(
        new CustomEvent("areaSeleccionada", {
            detail: { area: area }
        })
    );

}


/* =====================================================
   7. CONFIGURAR USUARIO ACTUAL
   ===================================================== */

function establecerUsuario(nombre, rol) {

    usuarioActual = nombre;
    rolActual = rol;

    console.log("Usuario:", usuarioActual);
    console.log("Rol:", rolActual);

}


/* =====================================================
   8. OBTENER INFORMACIÓN GENERAL
   ===================================================== */

function obtenerInformacionPlataforma() {

    return {
        nombre: CONFIGURACION.nombre,
        empresa: CONFIGURACION.empresa,
        planta: CONFIGURACION.planta,
        version: CONFIGURACION.version,
        areas: AREAS_EMPRESA.length,
        areaSeleccionada: areaSeleccionada,
        usuario: usuarioActual,
        rol: rolActual,
        activa: plataformaActiva
    };

}


/* =====================================================
   9. CERRAR SESIÓN VISUAL
   ===================================================== */

function cerrarSesionVisual() {

    usuarioActual = null;
    rolActual = null;
    areaSeleccionada = null;

    console.log("Sesión visual finalizada.");

}


/* =====================================================
   10. ARRANQUE AUTOMÁTICO
   ===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    inicializarPlataforma
);
