
import sqlite3
from pathlib import Path

# Ubicación de la base de datos
carpeta = Path(__file__).resolve().parent
ruta_db = carpeta / "inventarios_plataforma.db"

# Crear la conexión
conexion = sqlite3.connect(ruta_db)
cursor = conexion.cursor()

# Activar relaciones entre tablas
cursor.execute("PRAGMA foreign_keys = ON")

# TABLA DE ÁREAS
cursor.execute("""
CREATE TABLE IF NOT EXISTS areas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE
)
""")

# TABLA DE USUARIOS
cursor.execute("""
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    rol TEXT NOT NULL DEFAULT 'area',
    area_id INTEGER,
    FOREIGN KEY (area_id) REFERENCES areas(id)
)
""")

# TABLA DE INVENTARIOS
cursor.execute("""
CREATE TABLE IF NOT EXISTS inventarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    area_id INTEGER NOT NULL,
    nombre_archivo TEXT NOT NULL,
    ruta_archivo TEXT NOT NULL,
    fecha_carga DATETIME DEFAULT CURRENT_TIMESTAMP,
    estado TEXT NOT NULL DEFAULT 'Pendiente',
    FOREIGN KEY (area_id) REFERENCES areas(id)
)
""")

# TABLA DE OBSERVACIONES
cursor.execute("""
CREATE TABLE IF NOT EXISTS observaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inventario_id INTEGER NOT NULL,
    usuario_id INTEGER,
    comentario TEXT NOT NULL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventario_id) REFERENCES inventarios(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
)
""")

# REGISTRO DE LAS 13 ÁREAS
areas = [
    "PEOPLE",
    "MEDIO AMBIENTE",
    "INGENIERÍA",
    "ENVASADO",
    "COCIMIENTOS",
    "MNE",
    "SYE",
    "CALIDAD",
    "LOGÍSTICA",
    "LABORATORIO CENTRAL",
    "SERVICIO MÉDICO",
    "SST",
    "TAG"
]

for area in areas:
    cursor.execute(
        "INSERT OR IGNORE INTO areas (nombre) VALUES (?)",
        (area,)
    )

# Guardar cambios
conexion.commit()
conexion.close()

print("¡Base de datos creada correctamente!")
print("Se registraron las 13 áreas.")
print(f"Ubicación: {ruta_db}")
