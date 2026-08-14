#!/usr/bin/env bash
set -e

echo
echo "============================================================"
echo "   MATRIX TOWER  -  INSTALADOR AUTOMATICO"
echo "============================================================"
echo

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js no esta instalado."
  echo "Descargalo gratis en https://nodejs.org (boton LTS)."
  exit 1
fi
echo "[OK] Node.js detectado."

if [ ! -f .env ]; then
  printf 'DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db\n' > .env
  echo "[OK] Se creo el archivo .env"
  echo "Recuerda poner tu contrasena de PostgreSQL siguiendo el paso 3 de la guia COMO_INSTALAR.txt"
fi

echo
echo "[1/3] Instalando dependencias... puede tardar unos minutos"
echo
npm install

echo
echo "[2/3] Creando las tablas en PostgreSQL..."
echo
npx drizzle-kit push

echo
echo "[3/3] Compilando y arrancando Matrix Tower..."
echo
echo "Cuando veas Ready, abre tu navegador en: http://localhost:3000"
echo "Usuario: admin@matrixtower.com   Clave: *240712"
echo
npm run build
npm start
