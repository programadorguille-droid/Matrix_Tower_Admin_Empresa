@echo off
setlocal
chcp 65001 >nul
title Matrix Tower - Instalador

echo.
echo ============================================================
echo    MATRIX TOWER  -  INSTALADOR AUTOMATICO
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js no esta instalado.
    echo Descargalo gratis en https://nodejs.org - boton LTS -
    echo e instalalo con doble clic. Luego abre este archivo otra vez.
    echo.
    pause
    exit /b 1
)
echo [OK] Node.js detectado.

if not exist .env (
    echo DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db> .env
    echo [OK] Se creo el archivo .env
    echo Recuerda poner tu contrasena de PostgreSQL siguiendo el paso 3 de la guia COMO_INSTALAR.txt
)

echo.
echo [1/3] Instalando dependencias... puede tardar unos minutos
echo.
call npm install
if errorlevel 1 (
    echo.
    echo [ERROR] Fallo la instalacion.
    echo Revisa tu conexion a internet e intenta de nuevo.
    pause
    exit /b 1
)

echo.
echo [2/3] Creando las tablas en PostgreSQL...
echo.
call npx drizzle-kit push
if errorlevel 1 (
    echo.
    echo [ERROR] No se pudo conectar a PostgreSQL.
    echo Asegurate de que:
    echo   1. PostgreSQL esta corriendo.
    echo   2. La base de datos app_db existe - ver paso 2 de la guia.
    echo   3. La contrasena en .env es correcta - ver paso 3 de la guia.
    echo.
    pause
    exit /b 1
)

echo.
echo [3/3] Compilando y arrancando Matrix Tower...
echo.
echo Cuando veas Ready, abre tu navegador en: http://localhost:3000
echo Usuario: admin@matrixtower.com   Clave: *240712
echo.
call npm run build
if errorlevel 1 (
    echo [ERROR] Fallo la compilacion.
    pause
    exit /b 1
)

call npm start

pause
endlocal
