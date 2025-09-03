# 🧠 Opciones de Embeddings en MEMI

MEMI ahora soporta múltiples proveedores de embeddings, incluyendo **opciones completamente gratuitas** que no requieren API keys.

## 🆓 **Opciones Gratuitas (Sin API Key)**

### 1. **TF-IDF Embeddings** (Recomendado para uso gratuito)
- ✅ **Completamente gratis**
- ✅ **Funciona offline**
- ✅ **Buena calidad para búsqueda semántica**
- ✅ **Aprende del contenido almacenado**

```bash
export MEMI_EMBEDDING_PROVIDER=tfidf
```

### 2. **Hash-based Embeddings** (Más simple)
- ✅ **Completamente gratis**
- ✅ **Muy rápido**
- ✅ **Funciona offline**
- ⚠️ **Calidad básica**

```bash
export MEMI_EMBEDDING_PROVIDER=hash
```

## 💰 **Opción Premium (Requiere API Key)**

### 3. **OpenAI Embeddings** (Mejor calidad)
- 🔑 **Requiere API key**
- 💰 **Costo: ~$0.0001 por 1K tokens**
- ✅ **Máxima calidad semántica**
- ✅ **Entrenado en datos masivos**

```bash
export OPENAI_API_KEY=tu-api-key
export MEMI_EMBEDDING_PROVIDER=openai
```

## ⚙️ **Configuración**

### Configuración Automática (Recomendada)
```bash
# No configurar nada - MEMI elegirá automáticamente:
# - OpenAI si hay API key
# - TF-IDF si no hay API key
```

### Configuración Manual
```bash
# Forzar un proveedor específico
export MEMI_EMBEDDING_PROVIDER=tfidf  # o 'hash', 'openai', 'auto'
```

### En tu configuración MCP:
```json
{
  "memi": {
    "command": "node",
    "args": ["/path/to/MEMI/dist/index.js", "--stdio"],
    "env": {
      "NODE_ENV": "production",
      "MEMI_LOG_LEVEL": "info",
      "MEMI_EMBEDDING_PROVIDER": "tfidf",
      "MEMI_DB_PATH": "./memi_memory.db"
    }
  }
}
```

## 📊 **Comparación de Proveedores**

| Proveedor | Costo | Calidad | Velocidad | Offline | Dimensiones |
|-----------|-------|---------|-----------|---------|-------------|
| **TF-IDF** | 🆓 Gratis | ⭐⭐⭐⭐ | ⚡⚡⚡ | ✅ Sí | 512 |
| **Hash** | 🆓 Gratis | ⭐⭐ | ⚡⚡⚡⚡ | ✅ Sí | 384 |
| **OpenAI** | 💰 Pago | ⭐⭐⭐⭐⭐ | ⚡⚡ | ❌ No | 1536 |

## 🔍 **¿Qué son los Embeddings?**

Los embeddings convierten texto en vectores numéricos que capturan el significado semántico:

```
"El gato está durmiendo" → [0.1, -0.3, 0.8, ...]
"El felino está descansando" → [0.2, -0.2, 0.7, ...]
```

Esto permite:
- **Búsqueda semántica**: Encontrar "felino" cuando buscas "gato"
- **Similitud conceptual**: Relacionar conceptos similares
- **Contexto inteligente**: Entender el significado, no solo palabras exactas

## 🚀 **Migración de OpenAI a Gratuito**

### Paso 1: Cambiar configuración
```bash
# Antes (con OpenAI)
export OPENAI_API_KEY=sk-...
export MEMI_EMBEDDING_PROVIDER=openai

# Después (gratis)
unset OPENAI_API_KEY
export MEMI_EMBEDDING_PROVIDER=tfidf
```

### Paso 2: Reiniciar MEMI
```bash
npm run build
# Reiniciar tu cliente MCP
```

### Paso 3: ¡Listo!
- ✅ **Sin costos de API**
- ✅ **Funciona offline**
- ✅ **Búsqueda semántica funcional**

## 🧪 **Ejemplo de Uso**

```bash
# Configurar para uso gratuito
export MEMI_EMBEDDING_PROVIDER=tfidf

# Iniciar MEMI
npm start

# En tu cliente MCP:
{
  "name": "mem-store",
  "arguments": {
    "content": "Me gusta programar en Python y usar frameworks como Django",
    "source": "preferencias-usuario"
  }
}

# Buscar (funcionará semánticamente sin API key):
{
  "name": "mem-search", 
  "arguments": {
    "query": "desarrollo web con Python"
  }
}
# ✅ Encontrará la memoria sobre Django/Python
```

## 💡 **Recomendaciones**

### Para uso personal/desarrollo:
- **Usar TF-IDF** (gratis, buena calidad)

### Para producción con presupuesto:
- **Usar OpenAI** (mejor calidad, costo mínimo)

### Para prototipado rápido:
- **Usar Hash** (gratis, muy rápido)

### Para máxima privacidad:
- **Usar TF-IDF o Hash** (todo local, sin APIs externas)

## 🔧 **Solución de Problemas**

### Error: "No embedding provider available"
```bash
# Verificar configuración
echo $MEMI_EMBEDDING_PROVIDER

# Resetear a automático
export MEMI_EMBEDDING_PROVIDER=auto
```

### Búsqueda no encuentra resultados similares
```bash
# Cambiar a TF-IDF para mejor semántica
export MEMI_EMBEDDING_PROVIDER=tfidf
```

### Quiero máxima velocidad
```bash
# Usar embeddings hash
export MEMI_EMBEDDING_PROVIDER=hash
```

¡Ahora MEMI es **completamente funcional sin necesidad de API keys**! 🎉
