# Changelog - MVP Organizador de Fotos

## [v1.2.0] - 2026-02-08

### 🎯 Presets y Persistencia
- **Presets configurables** en `backend/config.json`
- Dropdown RSuite para seleccionar presets (auto-llena inputs)
- **Persistencia automática** de `lastRun`:
  - Se guarda al cambiar inputs o ejecutar
  - Se restaura al cargar la app
- Config endpoints: `GET /POST /api/config`

### 🛡️ Modo Seguro (Dry Run)
- **Toggle RSuite** para activar/desactivar Dry Run (default: ON)
- Dry Run = simulación sin mover archivos
- Modo Real = movimiento real con **modal de confirmación** obligatorio
- Backend pasa `DRY_RUN=1` env var a Python cuando está activado
- Response incluye `dryRun: boolean` y `usedPythonCmd`

### 🎨 UX Mejorada
- Botón cambia de color y texto según modo:
  - Azul "🔍 Ver Preview" (dry run)
  - Rojo "⚡ EJECUTAR REAL" (modo real)
- **Modal de confirmación** al ejecutar real:
  - Muestra rutas a modificar
  - Requiere confirmación explícita
- Visual feedback de estado con badges (DRY RUN / REAL)
- Auto-carga de config al iniciar app

### 📝 Backend
- Endpoint `GET /api/config` (lee config.json)
- Endpoint `POST /api/config` (actualiza config con validación)
- POST `/api/organize` acepta `dryRun: boolean`
- Validación de presets (no permite rutas raíz)
- Archivo `backend/config.json` con estructura inicial

### 📚 Docs
- Sección "Presets y Persistencia" en README
- Documentación de "Ejecución Real" y confirmación
- Nuevos endpoints en API docs
- CHANGELOG actualizado

## [v1.1.0] - 2026-02-08

### 🔒 Seguridad
- Validación robusta de paths en backend (bloquea raíz, loops, paths inválidos)
- Normalización con `path.resolve()` antes de ejecutar
- Spawn de Python sin shell (`shell: false`)
- Verificación de existencia de carpetas con `fs.existsSync` y `statSync`

### 🐍 Python Detection
- Detección automática de `python` vs `python3` (compatibilidad Windows/Linux/macOS)
- Mensaje claro si Python no está instalado o no está en PATH

### ⚡ Backend Improvements
- Endpoint `/api/organize` con validaciones exhaustivas:
  - Rutas mínimo 3 caracteres
  - No permite rutas raíz (`/`, `C:\`)
  - Previene overlap entre origen/destino
- Response incluye timestamps y duración:
  - `startedAt`, `finishedAt`, `durationMs`
- Mensajes de error consistentes (400: validation, 500: runtime)
- Script `dev` con nodemon en `package.json`

### 🎨 Frontend (UX)
- **Validación cliente:** botón deshabilitado si inputs inválidos
- **Helper text** en inputs con ejemplos y restricciones
- **Panel mejorado** para logs:
  - Separación visual stdout/stderr
  - Scroll automático si logs largos
  - Badge de estado (Éxito/Error)
- **Nuevos botones:**
  - 📋 Copiar Logs (clipboard API)
  - 🗑️ Limpiar resultado
- **Mejoras RSuite:**
  - `<Badge>`, `<ButtonToolbar>`, `<Divider>`
  - Muestra duración de ejecución
  - Timestamp de inicio/fin
- Constante `BACKEND_URL` centralizada
- Footer con recordatorio de seguridad

### 📚 Documentación
- Sección "Seguridad Mínima" en README principal
- Explicación de validaciones de rutas
- Nota sobre detección python/python3
- Ejemplo de response con timestamps
- Advertencia sobre exposición pública
- Creación de `CHANGELOG_MVP.md`

## [v1.0.0] - 2026-02-08 (Initial)

### ✨ Features Iniciales
- Backend Express con endpoint `/api/organize`
- Frontend React + Vite + RSuite
- Integración con script Python `organizar_fotos_diarias.py`
- UI básica con inputs y panel de resultados
- Documentación MVP inicial
