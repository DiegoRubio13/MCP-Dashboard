# 🚀 Setup del Dashboard MCP System

## ✅ Firebase Ya Configurado

Las credenciales de Firebase Service Account ya están configuradas en:
- `firebase-service-account.json`
- Project ID: `aiops-29b7f`

## ⚠️ Pasos Pendientes para Completar Setup

### 1. ✅ Firebase Ya Configurado 

Firebase está configurado para usar **Admin SDK** (servidor) solamente:
- ✅ Service Account configurado
- ✅ Solo se usa Firestore como base de datos
- ✅ No se necesita configuración web de Firebase

### 2. Configurar Firestore Database

1. En Firebase Console → **Firestore Database**
2. **Create database** → **Start in test mode** (para desarrollo)
3. Elegir región (us-central1 recomendado)

### 2. Obtener API Key de Gemini

1. Ve a [Google AI Studio](https://makersuite.google.com/app/apikey)
2. **Create API Key**
3. Copiar el API key
4. Actualizar en `.env.local`:
```env
GEMINI_API_KEY=tu_api_key_aqui
```

### 3. Configurar JWT Secrets

Actualizar en `.env.local` con valores seguros:
```env
JWT_SECRET=tu_clave_secreta_muy_larga_y_segura_123456789
NEXTAUTH_SECRET=otra_clave_secreta_diferente_987654321
```

## 🏃‍♂️ Ejecutar el Proyecto

Una vez completado el setup:

```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
npm run dev

# Abrir en navegador
# http://localhost:3000
```

## 🔧 Verificar Setup

1. **Página principal** debe cargar sin errores
2. **Chat assistant** debe responder (requiere Gemini API)
3. **Templates** deben generar dashboards con datos mock
4. **Firebase** debe conectarse (verificar en consola del navegador)

## 🐛 Troubleshooting

### Error: "Firebase not initialized"
- Verificar que todos los valores en `.env.local` están correctos
- Reiniciar servidor de desarrollo

### Error: "Gemini API failed"
- Verificar API key de Gemini
- Comprobar límites de la API gratuita

### Error: "Firestore permission denied"
- Configurar reglas de Firestore en modo test:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

## 📁 Estructura de Datos en Firestore

El sistema creará automáticamente estas colecciones:
- `dashboards/` - Dashboards guardados
- `metrics/` - Datos de sistema (mock)
- `sales/` - Datos de ventas (mock)

¡Una vez completado el setup, tendrás un sistema de dashboards completamente funcional! 🎉