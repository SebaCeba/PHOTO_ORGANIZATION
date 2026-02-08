import express from 'express';
import cors from 'cors';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;
const CONFIG_PATH = path.join(__dirname, 'config.json');

// Guardar proceso activo para poder cancelarlo
let currentProcess = null;

app.use(cors());
app.use(express.json());

// Leer config
function readConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      const defaultConfig = {
        presets: [],
        lastRun: { sourceDir: '', targetDir: '', dryRun: true }
      };
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(defaultConfig, null, 2));
      return defaultConfig;
    }
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  } catch (err) {
    console.error('Error leyendo config:', err);
    return { presets: [], lastRun: { sourceDir: '', targetDir: '', dryRun: true } };
  }
}

// Escribir config
function writeConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
    return true;
  } catch (err) {
    console.error('Error escribiendo config:', err);
    return false;
  }
}

// Detectar comando Python disponible
function detectPythonCommand() {
  return new Promise((resolve) => {
    const testPython = spawn('python', ['--version'], { shell: false });
    testPython.on('error', () => {
      // Intentar python3
      const testPython3 = spawn('python3', ['--version'], { shell: false });
      testPython3.on('error', () => resolve(null));
      testPython3.on('close', () => resolve('python3'));
    });
    testPython.on('close', () => resolve('python'));
  });
}

// Validar path no es raíz
function isRootPath(p) {
  const normalized = path.normalize(p);
  return normalized === '/' || 
         normalized === '\\' || 
         /^[A-Za-z]:\\?$/.test(normalized) || 
         /^[A-Za-z]:\/?$/.test(normalized);
}

// Validar sourceDir no contiene targetDir o viceversa
function pathsOverlap(source, target) {
  const normSource = path.resolve(source);
  const normTarget = path.resolve(target);
  return normTarget.startsWith(normSource + path.sep) || 
         normSource.startsWith(normTarget + path.sep) ||
         normSource === normTarget;
}

app.get('/api/config', (req, res) => {
  const config = readConfig();
  res.json(config);
});

app.post('/api/config', (req, res) => {
  const currentConfig = readConfig();
  const { presets, lastRun } = req.body;

  // Validar presets si vienen
  if (presets !== undefined) {
    if (!Array.isArray(presets)) {
      return res.status(400).json({ ok: false, error: 'presets debe ser un array' });
    }
    for (const preset of presets) {
      if (!preset.name || !preset.sourceDir || !preset.targetDir) {
        return res.status(400).json({ ok: false, error: 'Cada preset debe tener name, sourceDir y targetDir' });
      }
      if (isRootPath(preset.sourceDir) || isRootPath(preset.targetDir)) {
        return res.status(400).json({ ok: false, error: 'Los presets no pueden usar rutas raíz' });
      }
    }
    currentConfig.presets = presets;
  }

  // Validar lastRun si viene
  if (lastRun !== undefined) {
    if (typeof lastRun !== 'object') {
      return res.status(400).json({ ok: false, error: 'lastRun debe ser un objeto' });
    }
    currentConfig.lastRun = { ...currentConfig.lastRun, ...lastRun };
  }

  if (writeConfig(currentConfig)) {
    res.json({ ok: true, config: currentConfig });
  } else {
    res.status(500).json({ ok: false, error: 'Error guardando configuración' });
  }
});

app.post('/api/organize', async (req, res) => {
  const startedAt = new Date().toISOString();
  const startTime = Date.now();

  // Validación básica
  let { sourceDir, targetDir, dryRun } = req.body;
  const isDryRun = dryRun === true;

  if (!sourceDir || typeof sourceDir !== 'string' || !targetDir || typeof targetDir !== 'string') {
    return res.status(400).json({
      ok: false,
      error: 'sourceDir y targetDir son requeridos y deben ser strings'
    });
  }

  sourceDir = sourceDir.trim();
  targetDir = targetDir.trim();

  if (sourceDir.length < 3 || targetDir.length < 3) {
    return res.status(400).json({
      ok: false,
      error: 'Las rutas deben tener al menos 3 caracteres'
    });
  }

  // Normalizar rutas
  const normalizedSource = path.resolve(sourceDir);
  const normalizedTarget = path.resolve(targetDir);

  // Validar no son raíz
  if (isRootPath(normalizedSource)) {
    return res.status(400).json({
      ok: false,
      error: 'sourceDir no puede ser la raíz del sistema'
    });
  }

  if (isRootPath(normalizedTarget)) {
    return res.status(400).json({
      ok: false,
      error: 'targetDir no puede ser la raíz del sistema'
    });
  }

  // Validar no hay overlap
  if (pathsOverlap(normalizedSource, normalizedTarget)) {
    return res.status(400).json({
      ok: false,
      error: 'Las carpetas origen y destino no pueden estar contenidas una dentro de la otra'
    });
  }

  // Verificar existencia
  try {
    if (!fs.existsSync(normalizedSource)) {
      return res.status(400).json({
        ok: false,
        error: `La carpeta origen no existe: ${normalizedSource}`
      });
    }

    if (!fs.statSync(normalizedSource).isDirectory()) {
      return res.status(400).json({
        ok: false,
        error: `La ruta origen no es una carpeta: ${normalizedSource}`
      });
    }

    if (!fs.existsSync(normalizedTarget)) {
      return res.status(400).json({
        ok: false,
        error: `La carpeta destino no existe: ${normalizedTarget}`
      });
    }

    if (!fs.statSync(normalizedTarget).isDirectory()) {
      return res.status(400).json({
        ok: false,
        error: `La ruta destino no es una carpeta: ${normalizedTarget}`
      });
    }
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: `Error validando carpetas: ${err.message}`
    });
  }

  // Detectar Python
  const pythonCmd = await detectPythonCommand();
  if (!pythonCmd) {
    return res.status(500).json({
      ok: false,
      error: 'Python no encontrado. Instala Python 3 y asegúrate que esté en el PATH'
    });
  }

  const scriptPath = path.join(__dirname, '..', 'organizar_fotos_diarias.py');
  
  // Ejecutar sin shell, con env para dry run
  const env = { ...process.env };
  if (isDryRun) {
    env.DRY_RUN = '1';
  }
  // Configurar UTF-8 para Python
  env.PYTHONIOENCODING = 'utf-8';
  
  const pythonProcess = spawn(pythonCmd, [scriptPath, normalizedSource, normalizedTarget], {
    shell: false,
    env,
    encoding: 'utf8'
  });

  // Guardar referencia del proceso
  currentProcess = pythonProcess;

  let stdout = '';
  let stderr = '';
  let wasCancelled = false;

  pythonProcess.stdout.on('data', (data) => {
    const chunk = data.toString();
    stdout += chunk;
    console.log('[STDOUT]', chunk); // Log para debug
  });

  pythonProcess.stderr.on('data', (data) => {
    const chunk = data.toString();
    stderr += chunk;
    console.log('[STDERR]', chunk); // Log para debug
  });

  pythonProcess.on('close', (code) => {
    currentProcess = null; // Limpiar referencia
    const finishedAt = new Date().toISOString();
    const durationMs = Date.now() - startTime;

    res.json({
      ok: wasCancelled ? false : code === 0,
      code: wasCancelled ? null : code,
      cancelled: wasCancelled,
      stdout,
      stderr,
      startedAt,
      finishedAt,
      durationMs,
      dryRun: isDryRun,
      usedPythonCmd: pythonCmd
    });
  });

  pythonProcess.on('error', (error) => {
    const finishedAt = new Date().toISOString();
    const durationMs = Date.now() - startTime;

    res.status(500).json({
      ok: false,
      error: error.message,
      stdout,
      stderr,
      startedAt,
      finishedAt,
      durationMs,
      dryRun: isDryRun,
      usedPythonCmd: pythonCmd
    });
  });
  
  // Manejar cancelación
  pythonProcess.on('exit', (code, signal) => {
    if (signal === 'SIGTERM') {
      wasCancelled = true;
    }
  });
});

app.post('/api/cancel', (req, res) => {
  if (currentProcess) {
    console.log('🛑 Cancelando proceso...');
    currentProcess.kill('SIGTERM');
    res.json({ ok: true, message: 'Proceso cancelado' });
  } else {
    res.json({ ok: false, message: 'No hay proceso en ejecución' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend funcionando' });
});

app.get('/api/select-folder', async (req, res) => {
  try {
    console.log('📁 Petición de selección de carpeta recibida');
    // PowerShell script para abrir diálogo de selección de carpeta
    const psScript = `
      [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
      $OutputEncoding = [System.Text.Encoding]::UTF8
      Add-Type -AssemblyName System.Windows.Forms
      $folderBrowser = New-Object System.Windows.Forms.FolderBrowserDialog
      $folderBrowser.Description = "Selecciona una carpeta"
      $folderBrowser.ShowNewFolderButton = $true
      $folderBrowser.RootFolder = [System.Environment+SpecialFolder]::Desktop
      $result = $folderBrowser.ShowDialog()
      if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
        Write-Output $folderBrowser.SelectedPath
      } else {
        Write-Output "CANCELLED"
      }
    `;

    const psProcess = spawn('powershell', [
      '-NoProfile',
      '-OutputFormat', 'Text',
      '-Command', 
      `chcp 65001 > $null; ${psScript}`
    ], { 
      shell: false,
      encoding: 'utf8'
    });
    
    let selectedPath = '';
    let errorOutput = '';
    
    psProcess.stdout.on('data', (data) => {
      selectedPath += data.toString().trim();
    });

    psProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    psProcess.on('close', (code) => {
      console.log('📁 PowerShell cerrado. Path:', selectedPath, 'Error:', errorOutput);
      if (selectedPath && selectedPath !== 'CANCELLED') {
        res.json({ ok: true, path: selectedPath });
      } else {
        res.json({ ok: false, path: null });
      }
    });

    psProcess.on('error', (error) => {
      console.error('❌ Error en PowerShell:', error);
      res.status(500).json({ ok: false, error: error.message });
    });
  } catch (err) {
    console.error('❌ Error general:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Backend corriendo en http://localhost:${PORT}`);
});
