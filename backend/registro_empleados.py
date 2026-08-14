# -*- coding: utf-8 -*-
"""
Matrix Tower — Módulo de Registro de Empleados (backend Python).

Este módulo trabaja directamente contra PostgreSQL y comparte la MISMA tabla
`registro_empleados` que usa la interfaz web (Next.js). Cualquier empleado que
este módulo registre aparece al instante en el módulo web "Empleados", y
viceversa.

Columnas usadas por este módulo:
    empresa_id      INTEGER   (FK -> empresas.id)
    nombre          TEXT
    cargo           TEXT
    cedula          TEXT
    fecha_ingreso   TIMESTAMP (CURRENT_TIMESTAMP)

La tabla incluye columnas adicionales (email, telefono, departamento, salario,
estado, mode) que son NULL por defecto y pertenecen a la interfaz web; por lo
tanto este módulo funciona SIN necesidad de modificarlas.
"""

import os
import psycopg2


class RegistroEmpleados:
    def __init__(self, db_config):
        """
        Inicializa el gestor de empleados para Matrix Tower.
        Todo el almacenamiento y validación se realiza directamente en PostgreSQL.
        """
        self.db_config = db_config
        self.conexion = None
        self.conectar()

    def conectar(self):
        try:
            self.conexion = psycopg2.connect(**self.db_config)
            print("Conexión con la base de datos establecida para el registro de empleados.")
        except Exception as error:
            print(f"Error de conexión en el módulo de empleados: {error}")

    def registrar_empleado(self, empresa_id: int, nombre: str, cargo: str, cedula: str):
        """
        Registra un nuevo empleado asociado a una empresa en la base de datos.
        """
        if not self.conexion:
            print("No hay conexión activa con la base de datos.")
            return False

        query = """
            INSERT INTO registro_empleados (empresa_id, nombre, cargo, cedula, fecha_ingreso)
            VALUES (%s, %s, %s, %s, CURRENT_TIMESTAMP);
        """
        try:
            cursor = self.conexion.cursor()
            cursor.execute(query, (empresa_id, nombre, cargo, cedula))
            self.conexion.commit()
            cursor.close()
            print(f"Empleado '{nombre}' registrado exitosamente.")
            return True
        except Exception as error:
            self.conexion.rollback()
            print(f"Error al registrar al empleado: {error}")
            return False

    def obtener_empleados_por_empresa(self, empresa_id: int):
        """
        Extrae la lista completa de empleados de una empresa específica desde la base de datos.
        """
        if not self.conexion:
            return []

        query = "SELECT id, nombre, cargo, cedula, fecha_ingreso FROM registro_empleados WHERE empresa_id = %s;"
        try:
            cursor = self.conexion.cursor()
            cursor.execute(query, (empresa_id,))
            resultados = cursor.fetchall()
            cursor.close()
            return resultados
        except Exception as error:
            print(f"Error al consultar los empleados: {error}")
            return []

    def cerrar_conexion(self):
        if self.conexion:
            self.conexion.close()
            print("Conexión del módulo de empleados cerrada de forma segura.")


if __name__ == "__main__":
    # Configuración de conexión a PostgreSQL.
    #   Base de datos compartida con la interfaz web: app_db
    #   Puerto protegido: 5432
    #   (Clave maestra de Matrix Tower: *240712)
    config = {
        'dbname': os.environ.get('MATRIX_DB_NAME', 'app_db'),
        'user': os.environ.get('MATRIX_DB_USER', 'postgres'),
        'password': os.environ.get('MATRIX_DB_PASSWORD', 'postgres'),
        'host': os.environ.get('MATRIX_DB_HOST', '127.0.0.1'),
        'port': os.environ.get('MATRIX_DB_PORT', '5432'),
    }

    gestor = RegistroEmpleados(config)

    # Ejemplo de uso real (empresa_id=1 corresponde a la empresa sembrada
    # "Matrix Tower SAS"). Descomenta para registrar:
    # gestor.registrar_empleado(1, "Nuevo Empleado", "Cargo de prueba", "1.234.567.890")

    empleados = gestor.obtener_empleados_por_empresa(1)
    print("Empleados de la empresa 1:", empleados)

    gestor.cerrar_conexion()
    print("Módulo 'registro_empleados.py' cargado completamente y listo para ensamblar.")
