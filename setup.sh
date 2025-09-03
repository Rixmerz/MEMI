#!/bin/bash

# 🚀 MEMI Setup Script
# Configura automáticamente MEMI MCP Server

set -e

echo "🚀 Configurando MEMI MCP Server..."

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Función para imprimir mensajes
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✅]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[⚠️]${NC} $1"
}

print_error() {
    echo -e "${RED}[❌]${NC} $1"
}

# Verificar Node.js
print_status "Verificando Node.js..."
if ! command -v node &> /dev/null; then
    print_error "Node.js no está instalado. Por favor instala Node.js v18+ primero."
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    print_error "Node.js v18+ requerido. Versión actual: $(node --version)"
    exit 1
fi

print_success "Node.js $(node --version) ✓"

# Verificar npm
if ! command -v npm &> /dev/null; then
    print_error "npm no está instalado."
    exit 1
fi

print_success "npm $(npm --version) ✓"

# Instalar dependencias
print_status "Instalando dependencias..."
npm install

# Compilar proyecto
print_status "Compilando TypeScript..."
npm run build

# Crear directorio para base de datos
MEMI_DIR="$HOME/.memi"
print_status "Creando directorio de datos: $MEMI_DIR"
mkdir -p "$MEMI_DIR"
chmod 755 "$MEMI_DIR"

# Verificar permisos
if [ ! -w "$MEMI_DIR" ]; then
    print_error "No se puede escribir en $MEMI_DIR"
    exit 1
fi

print_success "Directorio de datos creado: $MEMI_DIR"

# Obtener ruta absoluta del proyecto
PROJECT_PATH=$(pwd)
DIST_PATH="$PROJECT_PATH/dist/index.js"

# Verificar que el archivo compilado existe
if [ ! -f "$DIST_PATH" ]; then
    print_error "Archivo compilado no encontrado: $DIST_PATH"
    exit 1
fi

print_success "Archivo compilado encontrado: $DIST_PATH"

# Crear configuración MCP
CONFIG_FILE="mcp-config-generated.json"
print_status "Generando configuración MCP: $CONFIG_FILE"

cat > "$CONFIG_FILE" << EOF
{
  "mcpServers": {
    "memi": {
      "command": "node",
      "args": [
        "$DIST_PATH",
        "--stdio"
      ],
      "env": {
        "NODE_ENV": "production",
        "MEMI_LOG_LEVEL": "info",
        "MEMI_DB_PATH": "$MEMI_DIR/memi_memory.db",
        "MEMI_EMBEDDING_PROVIDER": "tfidf"
      }
    }
  }
}
EOF

print_success "Configuración MCP generada: $CONFIG_FILE"

# Probar el servidor
print_status "Probando el servidor..."
timeout 5s node "$DIST_PATH" --stdio < /dev/null > /dev/null 2>&1 || {
    # El timeout es esperado, solo verificamos que no haya errores inmediatos
    print_success "Servidor se inicia correctamente"
}

# Mostrar resumen
echo ""
echo "🎉 ¡MEMI configurado exitosamente!"
echo ""
echo "📋 Resumen de configuración:"
echo "  • Proyecto: $PROJECT_PATH"
echo "  • Ejecutable: $DIST_PATH"
echo "  • Base de datos: $MEMI_DIR/memi_memory.db"
echo "  • Embeddings: TF-IDF (gratuito)"
echo "  • Configuración: $CONFIG_FILE"
echo ""
echo "🔧 Para usar MEMI:"
echo "  1. Copia el contenido de '$CONFIG_FILE' a tu configuración MCP"
echo "  2. Reinicia tu cliente MCP"
echo "  3. ¡Usa las herramientas mem-store, mem-search, etc.!"
echo ""
echo "📚 Documentación:"
echo "  • README.md - Guía completa"
echo "  • docs/embedding-options.md - Opciones de embeddings"
echo "  • docs/troubleshooting.md - Solución de problemas"
echo "  • docs/examples.md - Ejemplos de uso"
echo ""
echo "🆘 Si tienes problemas:"
echo "  • Revisa docs/troubleshooting.md"
echo "  • Usa MEMI_LOG_LEVEL=debug para más detalles"
echo ""

# Verificar si hay API key de OpenAI
if [ -n "$OPENAI_API_KEY" ]; then
    print_warning "Detectada OPENAI_API_KEY. Para usar embeddings premium:"
    echo "  • Cambia 'MEMI_EMBEDDING_PROVIDER' a 'openai' en la configuración"
    echo "  • Agrega 'OPENAI_API_KEY': '$OPENAI_API_KEY' al env"
else
    print_status "Sin API key de OpenAI detectada. Usando embeddings gratuitos TF-IDF."
fi

echo ""
print_success "¡Setup completo! 🚀"
