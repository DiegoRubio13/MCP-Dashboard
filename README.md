# Dashboard MCP System

Un sistema completo de dashboards con arquitectura modular usando MCPs (Model Context Protocols) y Gemini AI para interfaz conversacional.

## 🏗️ Arquitectura

### Componentes Principales

1. **Frontend (Next.js 14)**
   - Interfaz responsive con componentes modulares
   - Visualización de dashboards dinámicos e interactivos
   - Chat integrado con Gemini AI

2. **MCP Firebase Query** (`/mcp/firebase-query/`)
   - Gestiona operaciones CRUD en Firebase Firestore
   - Queries optimizadas y agregaciones
   - Listeners en tiempo real
   - Validación y sanitización de datos

3. **MCP Dashboard Generator** (`/mcp/dashboard-generator/`)
   - Genera visualizaciones dinámicamente
   - Soporta múltiples tipos de gráficos
   - Templates predefinidos
   - Exportación en múltiples formatos

4. **MCP Orquestador** (`/mcp/orchestrator/`)
   - Coordina comunicación entre MCPs y Gemini
   - Manejo de estado de conversación
   - Rate limiting y error handling

5. **Gemini AI Integration**
   - Procesamiento de lenguaje natural
   - Generación automática de dashboards
   - API gratuita con límites generosos

## 🚀 Características

- ✅ **Arquitectura Modular**: MCPs independientes y escalables
- ✅ **Chatbot Inteligente**: Interfaz conversacional con Gemini AI
- ✅ **Dashboards Dinámicos**: Múltiples tipos de visualización
- ✅ **Real-time Updates**: WebSockets y Firebase listeners
- ✅ **Autenticación JWT**: Sistema de seguridad robusto
- ✅ **Rate Limiting**: Protección contra abuso de API
- ✅ **Templates**: Dashboards predefinidos
- ✅ **Exportación**: PDF, PNG, CSV, JSON

## 📊 Tipos de Visualización Soportados

- **Gráficos**: Line, Bar, Pie, Doughnut, Area, Radar, Scatter, Heatmap
- **Métricas**: KPIs con tendencias y sparklines
- **Tablas**: Filtros, ordenamiento, paginación
- **Mapas**: Markers y heatmaps (próximamente)

## 🛠️ Instalación

### Prerrequisitos

- Node.js 18+
- npm o yarn
- Cuenta de Firebase
- API Key de Google Gemini

### Pasos de Instalación

1. **Clonar el repositorio**
```bash
git clone <repository-url>
cd dashboard-mcp-system
```

2. **Instalar dependencias**
```bash
npm install
```

3. **Configurar variables de entorno**
```bash
cp .env.example .env.local
```

4. **Configurar Firebase**
   - Crear proyecto en [Firebase Console](https://console.firebase.google.com)
   - Habilitar Firestore Database
   - Obtener configuración del proyecto
   - Actualizar variables en `.env.local`

5. **Configurar Gemini AI**
   - Obtener API Key de [Google AI Studio](https://makersuite.google.com)
   - Agregar `GEMINI_API_KEY` en `.env.local`

6. **Ejecutar en desarrollo**
```bash
npm run dev
```

## ⚙️ Configuración

### Variables de Entorno

```env
# Firebase Configuration
FIREBASE_API_KEY=your_firebase_api_key
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_sender_id
FIREBASE_APP_ID=your_app_id

# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Authentication
JWT_SECRET=your_secure_jwt_secret
NEXTAUTH_SECRET=your_nextauth_secret
NEXTAUTH_URL=http://localhost:3000
```

### Estructura de Firebase

```
dashboards/
  └── {dashboardId}
      ├── title: string
      ├── description: string
      ├── widgets: array
      ├── createdAt: timestamp
      └── updatedAt: timestamp

metrics/
  └── {metricId}
      ├── timestamp: timestamp
      ├── cpu: number
      ├── memory: number
      └── disk: number

sales/
  └── {saleId}
      ├── date: string
      ├── amount: number
      ├── orders: number
      └── customer: string
```

## 🗣️ Uso del Chatbot

### Comandos de Ejemplo

**Crear Dashboards:**
- "Create a sales dashboard"
- "Generate a system monitoring dashboard"
- "Make a dashboard showing user activity"

**Consultar Datos:**
- "Show me sales from last month"
- "Query all users registered today"
- "Get system metrics from the past hour"

**Personalización:**
- "Add a pie chart showing revenue by category"
- "Include CPU usage as a line chart"
- "Export this dashboard to PDF"

## 🔧 API Reference

### Endpoints

#### Chat API
```
POST /api/chat
Content-Type: application/json

{
  "message": "Create a sales dashboard",
  "userId": "user123"
}
```

#### Dashboard API
```
# Generate Dashboard
POST /api/dashboard
{
  "action": "generate",
  "spec": {...},
  "data": {...}
}

# Get Dashboard
GET /api/dashboard?id=dashboard123

# Get Template
GET /api/dashboard?template=sales-overview
```

### MCP Integration

#### Firebase MCP
```typescript
import FirebaseMCP from '@/mcp/firebase-query';

const firebaseMCP = new FirebaseMCP(firebaseConfig);

// Query data
const data = await firebaseMCP.executeQuery({
  collection: 'sales',
  filters: [
    { field: 'date', operator: '>=', value: '2024-01-01' }
  ],
  orderBy: { field: 'date', direction: 'desc' },
  limit: 100
});
```

#### Dashboard MCP
```typescript
import DashboardGeneratorMCP from '@/mcp/dashboard-generator';

const dashboardMCP = new DashboardGeneratorMCP();

// Generate dashboard
const dashboard = dashboardMCP.generateDashboard(spec, data);

// Save dashboard
const id = dashboardMCP.saveDashboard(dashboard);
```

## 🎨 Personalización

### Crear Templates Personalizados

```typescript
const customTemplate: DashboardSpec = {
  title: 'Custom Analytics',
  layout: 'grid',
  widgets: [
    {
      id: 'custom-metric',
      type: 'metric',
      title: 'Total Users',
      dataSource: 'users',
      config: {
        value: 'count',
        format: 'number'
      }
    }
  ]
};

dashboardMCP.templates.set('custom-analytics', customTemplate);
```

### Agregar Tipos de Gráficos

```typescript
// Extender ChartConfig en dashboard-generator/index.ts
interface ChartConfig {
  chartType: 'line' | 'bar' | 'pie' | 'custom-chart';
  // ... otras propiedades
}
```

## 🚀 Deployment

### Vercel (Recomendado)

1. **Conectar repositorio**
```bash
npx vercel --prod
```

2. **Configurar variables de entorno**
   - Ir a Vercel Dashboard
   - Agregar todas las variables de `.env.local`
   - Redeploy

### Docker

```dockerfile
# Dockerfile incluido en el proyecto
docker build -t dashboard-mcp-system .
docker run -p 3000:3000 dashboard-mcp-system
```

### Cloud Functions

Los MCPs pueden desplegarse como Cloud Functions independientes:

```bash
# Firebase Functions
firebase deploy --only functions

# Google Cloud Functions
gcloud functions deploy mcp-firebase-query
```

## 📈 Monitoreo y Analytics

### Métricas del Sistema

- Rate limiting por IP
- Uso de Gemini API
- Tiempo de respuesta de MCPs
- Errores y excepciones

### Dashboard de Administración

Accede a `/admin` para ver:
- Estado de los MCPs
- Estadísticas de uso
- Logs del sistema
- Gestión de usuarios

## 🤝 Contribución

1. Fork el repositorio
2. Crear branch: `git checkout -b feature/nueva-caracteristica`
3. Commit cambios: `git commit -am 'Agregar nueva característica'`
4. Push branch: `git push origin feature/nueva-caracteristica`
5. Crear Pull Request

## 📄 Licencia

MIT License - Ver [LICENSE](LICENSE) para más detalles.

## 🆘 Soporte

- **Issues**: [GitHub Issues](https://github.com/user/dashboard-mcp-system/issues)
- **Documentación**: [Wiki](https://github.com/user/dashboard-mcp-system/wiki)
- **Discusiones**: [GitHub Discussions](https://github.com/user/dashboard-mcp-system/discussions)

## 🔮 Roadmap

- [ ] Autenticación con OAuth2
- [ ] Visualizaciones 3D
- [ ] Integración con más bases de datos
- [ ] Modo offline
- [ ] Mobile app
- [ ] Plugin system
- [ ] Advanced analytics
- [ ] Multi-tenant support