# MVP - Organizador de Fotos con React + RSuite + Node.js

## 📁 Estructura del Proyecto

```
Organización de Fotos/
├── organizar_fotos_diarias.py    # Script Python principal
├── backend/
│   ├── package.json
│   ├── server.js                 # API Express
│   └── .gitignore
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx              # Componente principal con RSuite
│   │   └── App.css
│   └── .gitignore
└── docs/
    └── MVP_RSUI_Organizador.md   # Este archivo
```

## 🚀 Instalación

### Prerrequisitos
- **Node.js** >= 18.x
- **Python** >= 3.8 con Pillow instalado:
  ```bash
  pip install Pillow
  ```

### 1. Instalar dependencias del Backend

```bash
cd backend
npm install
```

### 2. Instalar dependencias del Frontend

```bash
cd ../frontend
npm install
```

## ▶️ Ejecución

### Backend (Terminal 1)

```bash
cd backend
npm install  # solo la primera vez
npm start
```

El backend estará corriendo en `http://localhost:3001`

### Frontend (Terminal 2)

```bash
cd frontend
npm install  # solo la primera vez
npm run dev
```

El frontend estará disponible en `http://localhost:3000`

## 🔧 Uso de la Aplicación

### Flujo Básico

1. Abre `http://localhost:3000` en tu navegador
2. **(Opcional)** Selecciona un **preset** si tienes rutas guardadas
3. Ingresa la ruta completa de la **Carpeta Origen** (donde están tus fotos)
4. Ingresa la ruta completa de la **Carpeta Destino** (donde se organizarán)
5. **Toggle "Modo Seguro"** (ON por defecto):
   - **ON (Dry Run)**: Solo simula, no mueve archivos realmente
   - **OFF (Real)**: Ejecuta movimiento real (pide confirmación)
6. Haz clic en:
   - **"🔍 Ver Preview"** (dry run) para simular sin cambios
   - **"⚡ EJECUTAR REAL"** para mover archivos (requiere confirmación)
7. Observa el resultado en el panel inferior con logs detallados

### Ejemplo de rutas en Windows:
- **Origen:** `C:\Users\Usuario\Fotos\Sin_Ordenar`
- **Destino:** `C:\Users\Usuario\Fotos\Organizadas`

### Presets y Persistencia

- Los **presets** se definen en `backend/config.json`
- La app **guarda automáticamente** las últimas rutas usadas (`lastRun`)
- Al recargar la página, se restauran las últimas rutas y el estado de dry run

### Ejecución Real (Modo NO Dry Run)

⚠️ **IMPORTANTE:** Cuando desactivas el toggle "Modo Seguro":
1. El botón cambia a **"⚡ EJECUTAR REAL"** (rojo)
2. Al hacer clic, aparece un **modal de confirmación**
3. Debes confirmar explícitamente para proceder
4. Los archivos **se moverán realmente** en el sistema de archivos

## 📡 API del Backend

### `POST /api/organize`

Ejecuta el script Python para organizar fotos.

**Request Body:**
```json
{
  "sourceDir": "C:\\Ruta\\Origen",
  "targetDir": "C:\\Ruta\\Destino",
  "dryRun": true
}
```

**Response (éxito):**
```json
{
  "ok": true,
  "code": 0,
  "stdout": "✅ Movido: foto1.jpg  →  2024-01-15/JPEG\n...",
  "stderr": "",
  "startedAt": "2026-02-08T10:30:00.000Z",
  "finishedAt": "2026-02-08T10:30:15.234Z",
  "durationMs": 15234,
  "dryRun": true,
  "usedPythonCmd": "python"
}
```

**Response (error):**
```json
{
  "ok": false,
  "code": 1,
  "stdout": "",
  "stderr": "Error: No se encontró la carpeta...",
  "dryRun": false,
  "usedPythonCmd": "python3"
}
```

### `GET /api/config`

Obtiene la configuración actual (presets y lastRun).

**Response:**
```json
{
  "presets": [
    {
      "name": "Mi Cámara → Organizadas",
      "sourceDir": "C:\\Fotos\\Sin_Ordenar",
      "tar, ButtonGroup, ButtonToolbar** - Botones y toolbars
- **Panel** - Contenedores con bordes
- **Message** - Mensajes de error/éxito
- **Loader** - Indicador de carga
- **Badge** - Indicadores de estado
- **SelectPicker** - Dropdown para presets
- **Toggle** - Switch Dry Run / Real
- **Modal** - Confirmación de ejecución real
- **Divider** - Separadores visuales
    "sourceDir": "C:\\Fotos\\Sin_Ordenar",
    "targetDir": "C:\\Fotos\\Organizadas",
    "dryRun": true
  }
}
```

### `POST /api/config`

Actualiza la configuración (merge con la existente).

**Request Body:**
```json
{
  "presets": [...],
  "lastRun": {
    "sourceDir": "...",
    "targetDir": "...",
    "dryRun": true
  }
}
```

**Response:**
```json
{
  "ok": true,
  "config": { ... }
}
```

### `GET /api/health`

Verifica el estado del servidor.

**Response:**
```json
{
  "status": "ok",
  "message": "Backend funcionando"
}
```

## 🎨 Componentes RSuite Utilizados

- **Container, Header, Content** - Layout
- **Form, FormGroup, FormControl, ControlLabel** - Formularios
- **Button** - Botón de acción principal
- **Panel** - Contenedores con bordes
- **Message** - Mensajes de error
- **Loader** - Indicador de carga

## � Seguridad Mínima

Este MVP incluye validaciones básicas para evitar errores comunes:

### Validaciones de Rutas (Backend)
- ✅ Rechaza rutas vacías o menores a 3 caracteres
- ✅ Bloquea carpetas raíz (`/`, `C:\`, etc.)
- ✅ Previene loops: detecta si origen está dentro de destino (o viceversa)
- ✅ Verifica que las carpetas existan antes de ejecutar
- ✅ Normaliza paths con `path.resolve()`
- ✅ Ejecuta Python sin shell (`spawn` con `shell: false`)

### Detección Automática de Python
El backend intenta `python` primero; si falla (ENOENT), intenta `python3`.
Esto funciona en Windows (donde suele ser `python`) y Linux/macOS (donde suele ser `python3`).

### Validaciones de Rutas (Frontend)
- Inputs deshabilitados si rutas < 3 caracteres
- Rechazo básico de rutas raíz obvias
- Mensajes claros en casos de error

**⚠️ IMPORTANTE:** Este MVP es para **uso local privado**. NO exponerlo públicamente sin:
- Autenticación (usuario/contraseña, OAuth, etc.)
- Rate limiting
- Validación avanzada de paths (jail/chroot)
- HTTPS
- Sanitización completa de inputs

## 📝 Notas Importantes

1. **Python debe estar en el PATH** del sistema (el backend detecta `python` o `python3` automáticamente)
2. La estructura de carpetas origen debe incluir subcarpetas `jpeg/` y `raw/`
3. El script organiza archivos por fecha en formato `YYYY-MM-DD`
4. Los archivos RAW incluyen sidecars (`.xmp`, `.pp3`) automáticamente
5. Para modo de prueba, cambia `DRY_RUN = True` en `organizar_fotos_diarias.py`
6. Las carpetas origen y destino **deben existir previamente**

## 🛠️ Desarrollo

### Scripts disponibles

**Backend:**
- `npm start` - Inicia el servidor
- `npm run dev` - Inicia con auto-reload (Node 18+)

**Frontend:**
- `npm run dev` - Servidor de desarrollo Vite
- `npm run build` - Build de producción
- `npm run preview` - Preview del build

## 🐛 Troubleshooting

**Error: Python no encontrado**
- Verifica que Python esté en el PATH: `python --version`
- En Windows, puede ser `python` o `python3`

**Error: No se puede conectar al backend**
- Verifica que el backend esté corriendo en el puerto 3001
- Revisa la configuración de proxy en `vite.config.js`

**Error de permisos**
- Asegúrate de tener permisos de escritura en las carpetas origen/destino

## 📦 Próximas Mejoras

- [ ] Selector de carpetas con diálogo nativo
- [ ] Barra de progreso en tiempo real
- [ ] Vista previa de archivos a organizar
- [ ] Historial de operaciones
- [ ] Modo "deshacer" operación
