# 🔧 Solución de Problemas MEMI

## ❌ **Error: `SQLITE_CANTOPEN: unable to open database file`**

### 🔍 **Causa**
MEMI no puede crear o acceder al archivo de base de datos SQLite.

### ✅ **Soluciones**

#### 1. **Verificar Permisos de Directorio**
```bash
# Crear directorio con permisos correctos
mkdir -p ~/.memi
chmod 755 ~/.memi

# Verificar permisos
ls -la ~/.memi
```

#### 2. **Usar Ruta Absoluta Segura**
```json
{
  "memi": {
    "env": {
      "MEMI_DB_PATH": "/Users/tu-usuario/.memi/memi_memory.db"
    }
  }
}
```

#### 3. **Usar Directorio Temporal (Desarrollo)**
```json
{
  "memi": {
    "env": {
      "MEMI_DB_PATH": "/tmp/memi_memory.db"
    }
  }
}
```

#### 4. **Verificar Espacio en Disco**
```bash
df -h  # Verificar espacio disponible
```

## ❌ **Error: `Server disconnected`**

### 🔍 **Causa**
El servidor MEMI se cierra inesperadamente.

### ✅ **Soluciones**

#### 1. **Verificar Logs Detallados**
```json
{
  "memi": {
    "env": {
      "MEMI_LOG_LEVEL": "debug"
    }
  }
}
```

#### 2. **Probar Manualmente**
```bash
cd /Users/juanpablodiaz/my_projects/MEMI
node dist/index.js --stdio
```

#### 3. **Verificar Dependencias**
```bash
npm install
npm run build
```

## ❌ **Error: `Module not found`**

### 🔍 **Causa**
Archivos no compilados o rutas incorrectas.

### ✅ **Soluciones**

#### 1. **Recompilar Proyecto**
```bash
cd /Users/juanpablodiaz/my_projects/MEMI
npm run build
```

#### 2. **Verificar Ruta en Configuración**
```json
{
  "memi": {
    "command": "node",
    "args": [
      "/Users/juanpablodiaz/my_projects/MEMI/dist/index.js",
      "--stdio"
    ]
  }
}
```

## ❌ **Error: `No embedding provider available`**

### 🔍 **Causa**
Configuración de embeddings incorrecta.

### ✅ **Soluciones**

#### 1. **Usar Proveedor Gratuito**
```json
{
  "memi": {
    "env": {
      "MEMI_EMBEDDING_PROVIDER": "tfidf"
    }
  }
}
```

#### 2. **Verificar API Key (si usas OpenAI)**
```bash
echo $OPENAI_API_KEY
```

## 🔧 **Configuración Recomendada (Funciona Siempre)**

```json
{
  "mcpServers": {
    "memi": {
      "command": "node",
      "args": [
        "/Users/juanpablodiaz/my_projects/MEMI/dist/index.js",
        "--stdio"
      ],
      "env": {
        "NODE_ENV": "production",
        "MEMI_LOG_LEVEL": "info",
        "MEMI_DB_PATH": "/Users/juanpablodiaz/.memi/memi_memory.db",
        "MEMI_EMBEDDING_PROVIDER": "tfidf"
      }
    }
  }
}
```

## 🧪 **Pruebas de Diagnóstico**

### 1. **Probar Compilación**
```bash
cd /Users/juanpablodiaz/my_projects/MEMI
npm run build
echo $?  # Debe ser 0
```

### 2. **Probar Importación**
```bash
node -e "require('./dist/index.js'); console.log('✅ Import OK')"
```

### 3. **Probar Base de Datos**
```bash
# Crear directorio de prueba
mkdir -p /tmp/memi-test
export MEMI_DB_PATH="/tmp/memi-test/test.db"
export MEMI_LOG_LEVEL="debug"

# Ejecutar servidor
node dist/index.js --stdio
```

### 4. **Probar Embeddings**
```bash
export MEMI_EMBEDDING_PROVIDER="tfidf"
node -e "
const { EmbeddingService } = require('./dist/core/embeddings.js');
const service = new EmbeddingService();
console.log('Provider:', service.getProviderName());
"
```

## 📋 **Checklist de Verificación**

- [ ] ✅ **Proyecto compilado**: `npm run build` exitoso
- [ ] ✅ **Permisos de directorio**: `~/.memi` existe y es escribible
- [ ] ✅ **Ruta absoluta**: Usar ruta completa en configuración MCP
- [ ] ✅ **Proveedor de embeddings**: Configurado (tfidf recomendado)
- [ ] ✅ **Logs habilitados**: `MEMI_LOG_LEVEL=debug` para diagnóstico
- [ ] ✅ **Node.js versión**: v18+ requerido

## 🆘 **Si Nada Funciona**

### Configuración Mínima de Emergencia:
```json
{
  "mcpServers": {
    "memi": {
      "command": "node",
      "args": [
        "/Users/juanpablodiaz/my_projects/MEMI/dist/index.js",
        "--stdio"
      ],
      "env": {
        "MEMI_DB_PATH": "/tmp/memi_emergency.db",
        "MEMI_EMBEDDING_PROVIDER": "hash",
        "MEMI_LOG_LEVEL": "debug"
      }
    }
  }
}
```

### Pasos de Emergencia:
1. **Usar `/tmp/` para base de datos** (siempre escribible)
2. **Usar embeddings `hash`** (más simple)
3. **Activar logs `debug`** (ver errores detallados)
4. **Recompilar todo**: `npm install && npm run build`

## 📞 **Información de Debug**

Para reportar problemas, incluir:

```bash
# Información del sistema
node --version
npm --version
pwd
ls -la dist/

# Variables de entorno
echo "MEMI_DB_PATH: $MEMI_DB_PATH"
echo "MEMI_LOG_LEVEL: $MEMI_LOG_LEVEL"
echo "MEMI_EMBEDDING_PROVIDER: $MEMI_EMBEDDING_PROVIDER"

# Permisos
ls -la ~/.memi/ 2>/dev/null || echo "~/.memi no existe"
```

¡Con estas soluciones, MEMI debería funcionar correctamente! 🎉
