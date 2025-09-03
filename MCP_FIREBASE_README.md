# 🔒 Firebase MCP - READ ONLY VERSION

## 📋 Descripción

El MCP (Model Context Protocol) de Firebase está configurado en **modo de solo lectura**. Esto significa que **ÚNICAMENTE** puede realizar consultas (queries) y **NO** puede modificar, crear o eliminar datos en Firebase.

## ✅ Operaciones Permitidas

### 🔍 Consultas (Queries)
- `executeQuery()` - Ejecutar consultas con filtros, ordenamiento y límites
- `getById()` - Obtener un documento específico por ID
- `count()` - Contar documentos en una colección
- `aggregate()` - Realizar agregaciones (sum, avg, count, min, max)
- `listCollections()` - Listar colecciones disponibles
- `getCollectionStats()` - Obtener estadísticas de una colección
- `search()` - Buscar texto en documentos

### 📊 Ejemplos de Uso

```typescript
// Obtener los 10 registros más recientes de logs
const logsData = await firebaseReadOnly.executeQuery({
  collection: 'logs',
  limit: 10,
  orderBy: { field: 'timestamp', direction: 'desc' }
});

// Filtrar por CPU usage mayor a 80%
const highCpuData = await firebaseReadOnly.executeQuery({
  collection: 'logs',
  filters: [
    { field: 'cpu_usage', operator: '>', value: 80 }
  ]
});

// Obtener agregaciones por fecha
const dailyStats = await firebaseReadOnly.aggregate({
  collection: 'logs',
  groupBy: 'date',
  aggregations: [
    { field: 'cpu_usage', operation: 'avg' },
    { field: 'latency_ms', operation: 'max' }
  ]
});
```

## ❌ Operaciones Deshabilitadas

Estas operaciones **NO están disponibles** y lanzan errores:

- `create()` - ❌ No puede crear documentos
- `update()` - ❌ No puede actualizar documentos  
- `delete()` - ❌ No puede eliminar documentos
- `batchOperation()` - ❌ No puede hacer operaciones en lote
- `seedSampleData()` - ❌ No puede insertar datos de prueba

### 🚫 Mensaje de Error
Si intentas usar una operación de escritura, verás:
```
WRITE OPERATION DISABLED: This MCP is read-only. Cannot [operation] documents.
```

## 🔧 Configuración Técnica

### Archivo Principal
- **Ubicación**: `/mcp/firebase-query/readonly.ts`
- **Clase**: `FirebaseReadOnlyMCP`
- **Hereda de**: Firebase Admin SDK (solo métodos de lectura)

### Integración
```typescript
import FirebaseReadOnlyMCP from '@/mcp/firebase-query/readonly';

const firebaseReadOnly = new FirebaseReadOnlyMCP();
```

## 📊 Datos Disponibles

El sistema tiene acceso de solo lectura a estas colecciones:

| Colección | Registros | Campos Principales |
|-----------|-----------|-------------------|
| `logs` | 30 | timestamp, cpu_usage, ram_usage, latency_ms, anomaly |
| `sales` | 30 | date, amount, orders, customer |
| `metrics` | 100 | timestamp, cpu, memory, disk |

## 🎯 Casos de Uso

### 1. Dashboard de Logs del Sistema
```typescript
// Obtener logs recientes para dashboard
const recentLogs = await firebaseReadOnly.executeQuery({
  collection: 'logs',
  limit: 20,
  orderBy: { field: 'timestamp', direction: 'desc' }
});
```

### 2. Análisis de Anomalías
```typescript
// Filtrar solo anomalías detectadas
const anomalies = await firebaseReadOnly.executeQuery({
  collection: 'logs',
  filters: [
    { field: 'anomaly', operator: '==', value: true }
  ]
});
```

### 3. Estadísticas de Rendimiento
```typescript
// Obtener promedios de CPU y RAM
const perfStats = await firebaseReadOnly.aggregate({
  collection: 'logs',
  groupBy: 'date',
  aggregations: [
    { field: 'cpu_usage', operation: 'avg' },
    { field: 'ram_usage', operation: 'avg' },
    { field: 'latency_ms', operation: 'avg' }
  ]
});
```

## 🛡️ Seguridad

- ✅ **Protección contra escritura accidental**
- ✅ **Preservación de datos existentes** 
- ✅ **Solo operaciones de lectura permitidas**
- ✅ **Acceso controlado y auditado**

## 🔄 Chat Integration

El chatbot usa este MCP para:
- Consultar datos existentes en Firebase
- Generar dashboards con datos reales
- Responder preguntas sobre los logs y métricas
- **SIN** crear, modificar o eliminar información

---
**⚠️ IMPORTANTE**: Este MCP está diseñado específicamente para ser de solo lectura. No intentes modificar los métodos de escritura ya que están intencionalmente deshabilitados por seguridad.