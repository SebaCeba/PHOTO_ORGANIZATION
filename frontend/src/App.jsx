import { useState, useEffect } from 'react'
import { 
  Container, 
  Header, 
  Content, 
  Form, 
  Button, 
  Panel, 
  Message,
  Loader,
  ButtonGroup,
  ButtonToolbar,
  Divider,
  Badge,
  SelectPicker,
  Toggle,
  Modal,
  Input,
  InputGroup,
  IconButton,
  Progress
} from 'rsuite'
import FolderFillIcon from '@rsuite/icons/FolderFill'

const BACKEND_URL = 'http://localhost:3001/api';

function App() {
  const [sourceDir, setSourceDir] = useState('')
  const [targetDir, setTargetDir] = useState('')
  const [dryRun, setDryRun] = useState(true)
  const [presets, setPresets] = useState([])
  const [selectedPreset, setSelectedPreset] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [progress, setProgress] = useState({ current: 0, total: 0, category: '', file: '' })
  const [liveLog, setLiveLog] = useState('')

  // Cargar config al inicio
  useEffect(() => {
    loadConfig();
  }, []);

  // Auto-guardar lastRun cuando cambian inputs o dryRun
  useEffect(() => {
    if (sourceDir || targetDir) {
      saveLastRun();
    }
  }, [sourceDir, targetDir, dryRun]);

  const loadConfig = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/config`);
      const data = await response.json();
      setPresets(data.presets || []);
      if (data.lastRun) {
        setSourceDir(data.lastRun.sourceDir || '');
        setTargetDir(data.lastRun.targetDir || '');
        setDryRun(data.lastRun.dryRun !== false); // default true
      }
    } catch (err) {
      console.error('Error cargando config:', err);
    }
  };

  const saveLastRun = async () => {
    try {
      await fetch(`${BACKEND_URL}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lastRun: { sourceDir, targetDir, dryRun }
        })
      });
    } catch (err) {
      console.error('Error guardando lastRun:', err);
    }
  };

  const isValidPath = (path) => {
    if (!path || path.trim().length < 3) return false;
    const trimmed = path.trim();
    // Evitar rutas raíz obvias
    if (trimmed === '/' || trimmed === '\\' || /^[A-Za-z]:\\?$/.test(trimmed)) return false;
    return true;
  };

  const isFormValid = isValidPath(sourceDir) && isValidPath(targetDir);

  const handlePresetChange = (value) => {
    const preset = presets.find(p => p.name === value);
    if (preset) {
      setSelectedPreset(value);
      setSourceDir(preset.sourceDir);
      setTargetDir(preset.targetDir);
    }
  };

  const handleOrganize = async (confirmedRealRun = false) => {
    if (!isFormValid) {
      setError('Por favor ingresa rutas válidas (mínimo 3 caracteres, no raíz del sistema)');
      return;
    }

    // Si NO es dry run y NO está confirmado, mostrar modal
    if (!dryRun && !confirmedRealRun) {
      setShowConfirmModal(true);
      return;
    }

    setLoading(true)
    setError(null)
    setResult(null)
    setShowConfirmModal(false)
    setProgress({ current: 0, total: 0, category: '', file: '' })
    setLiveLog('Iniciando...\n')

    try {
      const response = await fetch(`${BACKEND_URL}/organize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sourceDir, targetDir, dryRun })
      })

      const data = await response.json()
      
      // Actualizar log en vivo con el resultado final
      if (data.stdout) {
        setLiveLog(data.stdout);
      }
      
      // Parsear progreso del stdout
      if (data.stdout) {
        const progressLines = data.stdout.split('\n').filter(l => l.startsWith('PROGRESS:'));
        if (progressLines.length > 0) {
          const lastProgress = progressLines[progressLines.length - 1];
          const parts = lastProgress.split(':');
          if (parts.length >= 4) {
            const [current, total] = parts[1].split('/');
            setProgress({ 
              current: parseInt(current), 
              total: parseInt(total), 
              category: parts[2], 
              file: parts[3] 
            });
          }
        }
      }

      if (response.ok && data.ok) {
        setResult(data)
        setError(null)
      } else {
        setError(data.error || 'Error al organizar archivos')
        setResult(data)
      }
    } catch (err) {
      setError('Error de conexión con el servidor: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/cancel`, {
        method: 'POST'
      });
      const data = await response.json();
      if (data.ok) {
        setError('⚠️ Proceso cancelado por el usuario');
        setLoading(false);
      }
    } catch (err) {
      console.error('Error cancelando:', err);
    }
  };

  const handleCopyLogs = () => {
    if (!result) return;
    const logs = `=== STDOUT ===\n${result.stdout || '(vacío)'}\n\n=== STDERR ===\n${result.stderr || '(vacío)'}`;
    navigator.clipboard.writeText(logs).then(() => {
      alert('Logs copiados al portapapeles');
    }).catch(() => {
      alert('Error al copiar logs');
    });
  };

  const handleClear = () => {
    setResult(null);
    setError(null);
  };

  const handleSelectFolder = async (type) => {
    console.log('🔵 Botón clickeado, tipo:', type);
    try {
      console.log('🔵 Haciendo fetch a:', `${BACKEND_URL}/select-folder`);
      const response = await fetch(`${BACKEND_URL}/select-folder`);
      console.log('🔵 Response:', response.status);
      const data = await response.json();
      console.log('🔵 Data recibida:', data);
      
      if (data.ok && data.path) {
        console.log('✅ Carpeta seleccionada:', data.path);
        if (type === 'source') {
          setSourceDir(data.path);
        } else {
          setTargetDir(data.path);
        }
      } else {
        console.log('⚠️ Usuario canceló o no seleccionó carpeta');
      }
    } catch (err) {
      console.error('❌ Error seleccionando carpeta:', err);
    }
  };

  return (
    <Container style={{ padding: '20px', maxWidth: '1000px', margin: '0 auto' }}>
      <Header>
        <h1 style={{ marginBottom: '10px' }}>📸 Organizador de Fotos por Fecha</h1>
        <p style={{ color: '#666', fontSize: '14px' }}>
          Organiza automáticamente tus fotos en carpetas por fecha (YYYY-MM-DD)
        </p>
      </Header>
      
      <Content>
        <Panel header="Configuración" bordered style={{ marginBottom: '20px' }}>
          <Form fluid>
            {presets.length > 0 && (
              <Form.Group>
                <Form.ControlLabel>Preset (opcional)</Form.ControlLabel>
                <SelectPicker
                  data={presets.map(p => ({ label: p.name, value: p.name }))}
                  value={selectedPreset}
                  onChange={handlePresetChange}
                  placeholder="Selecciona un preset..."
                  block
                  cleanable
                />
              </Form.Group>
            )}

            <Form.Group>
              <Form.ControlLabel>Carpeta Origen *</Form.ControlLabel>
              <InputGroup>
                <Input
                  name="sourceDir"
                  placeholder="Ej: C:\Users\Usuario\Fotos\Sin_Ordenar"
                  value={sourceDir}
                  onChange={setSourceDir}
                />
                <InputGroup.Button onClick={() => handleSelectFolder('source')}>
                  <FolderFillIcon />
                </InputGroup.Button>
              </InputGroup>
              <Form.HelpText style={{ fontSize: '12px', color: '#999' }}>
                Carpeta donde están los archivos a organizar (debe contener subcarpetas /jpeg y /raw)
              </Form.HelpText>
            </Form.Group>

            <Form.Group>
              <Form.ControlLabel>Carpeta Destino *</Form.ControlLabel>
              <InputGroup>
                <Input
                  name="targetDir"
                  placeholder="Ej: C:\Users\Usuario\Fotos\Organizadas"
                  value={targetDir}
                  onChange={setTargetDir}
                />
                <InputGroup.Button onClick={() => handleSelectFolder('target')}>
                  <FolderFillIcon />
                </InputGroup.Button>
              </InputGroup>
              <Form.HelpText style={{ fontSize: '12px', color: '#999' }}>
                Carpeta donde se crearán las carpetas por fecha (no puede ser la misma ni contener la origen)
              </Form.HelpText>
            </Form.Group>

            <Form.Group>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <Toggle 
                  checked={dryRun} 
                  onChange={setDryRun}
                  checkedChildren="Modo Seguro ON"
                  unCheckedChildren="Modo REAL"
                />
                <span style={{ fontSize: '13px', color: dryRun ? '#52c41a' : '#ff4d4f', fontWeight: 'bold' }}>
                  {dryRun ? '✅ Simulación (no se moverán archivos)' : '⚠️ EJECUTAR REAL (modificará archivos)'}
                </span>
              </div>
              <Form.HelpText style={{ fontSize: '12px', color: '#999' }}>
                En modo seguro solo verás qué archivos se moverían, sin realizar cambios reales
              </Form.HelpText>
            </Form.Group>

            <Form.Group>
              <ButtonToolbar>
                <Button 
                  appearance="primary" 
                  onClick={() => handleOrganize(false)}
                  disabled={loading || !isFormValid}
                  block
                  size="lg"
                  color={dryRun ? 'blue' : 'red'}
                >
                  {loading ? <Loader content="Organizando..." /> : (dryRun ? '🔍 Ver Preview' : '⚡ EJECUTAR REAL')}
                </Button>
                {loading && (
                  <Button 
                    appearance="default" 
                    onClick={handleCancel}
                    color="orange"
                    size="lg"
                  >
                    Cancelar
                  </Button>
                )}
              </ButtonToolbar>
            </Form.Group>

            {loading && progress.total > 0 && (
              <Form.Group>
                <Panel bordered style={{ marginTop: '15px' }}>
                  <Progress.Line 
                    percent={Math.round((progress.current / progress.total) * 100)} 
                    status={progress.current === progress.total ? 'success' : 'active'}
                    strokeColor="#3498ff"
                  />
                  <div style={{ marginTop: '10px', fontSize: '13px', color: '#666' }}>
                    <div><strong>Categoría:</strong> {progress.category}</div>
                    <div><strong>Progreso:</strong> {progress.current} / {progress.total} archivos</div>
                    <div style={{ 
                      whiteSpace: 'nowrap', 
                      overflow: 'hidden', 
                      textOverflow: 'ellipsis' 
                    }}>
                      <strong>Archivo:</strong> {progress.file}
                    </div>
                  </div>
                </Panel>
              </Form.Group>
            )}

            {loading && liveLog && (
              <Form.Group>
                <Panel header="📋 Log en Vivo" bordered style={{ marginTop: '15px' }}>
                  <pre style={{
                    background: '#f5f5f5',
                    padding: '10px',
                    borderRadius: '4px',
                    maxHeight: '300px',
                    overflow: 'auto',
                    fontSize: '12px',
                    margin: 0
                  }}>
                    {liveLog}
                  </pre>
                </Panel>
              </Form.Group>
            )}
          </Form>
        </Panel>

        <Modal open={showConfirmModal} onClose={() => setShowConfirmModal(false)} size="xs">
          <Modal.Header>
            <Modal.Title>⚠️ Confirmación de Ejecución Real</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p>Estás a punto de <strong>mover archivos realmente</strong>.</p>
            <p>Esta acción <strong>modificará</strong> tu sistema de archivos.</p>
            <p style={{ marginTop: '15px', fontSize: '13px', color: '#666' }}>
              <strong>Origen:</strong> {sourceDir}<br />
              <strong>Destino:</strong> {targetDir}
            </p>
            <p style={{ marginTop: '15px', color: '#ff4d4f' }}>
              ¿Deseas continuar?
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button onClick={() => setShowConfirmModal(false)} appearance="subtle">
              Cancelar
            </Button>
            <Button onClick={() => handleOrganize(true)} appearance="primary" color="red">
              Sí, ejecutar real
            </Button>
          </Modal.Footer>
        </Modal>

        {error && (
          <Message showIcon type="error" style={{ marginBottom: '20px' }} closable onClose={() => setError(null)}>
            <strong>Error:</strong> {error}
          </Message>
        )}

        {result && (
          <Panel 
            header={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Resultado</span>
                <Badge content={result.ok ? 'Éxito' : 'Error'} color={result.ok ? 'green' : 'red'} />
              </div>
            } 
            bordered
          >
            <div style={{ marginBottom: '15px' }}>
              <div style={{ marginBottom: '8px' }}>
                <strong>Estado:</strong> {result.ok ? '✅ Completado' : '❌ Error'} 
                <span style={{ marginLeft: '15px' }}>
                  <strong>Código:</strong> {result.code}
                </span>
                {result.dryRun !== undefined && (
                  <span style={{ marginLeft: '15px' }}>
                    <Badge content={result.dryRun ? 'DRY RUN' : 'REAL'} color={result.dryRun ? 'green' : 'orange'} />
                  </span>
                )}
              </div>
              {result.durationMs && (
                <div style={{ fontSize: '13px', color: '#666' }}>
                  <strong>Duración:</strong> {(result.durationMs / 1000).toFixed(2)}s
                  <span style={{ marginLeft: '15px' }}>
                    <strong>Inicio:</strong> {new Date(result.startedAt).toLocaleString()}
                  </span>
                  {result.usedPythonCmd && (
                    <span style={{ marginLeft: '15px' }}>
                      <strong>Python:</strong> {result.usedPythonCmd}
                    </span>
                  )}
                </div>
              )}
            </div>

            <Divider />

            <ButtonToolbar style={{ marginBottom: '15px' }}>
              <ButtonGroup>
                <Button size="sm" appearance="subtle" onClick={handleCopyLogs}>
                  📋 Copiar Logs
                </Button>
                <Button size="sm" appearance="subtle" onClick={handleClear}>
                  🗑️ Limpiar
                </Button>
              </ButtonGroup>
            </ButtonToolbar>

            {result.stdout && (
              <div style={{ marginBottom: '15px' }}>
                <strong>📤 Salida (stdout):</strong>
                <Panel 
                  bordered 
                  style={{ 
                    marginTop: '8px', 
                    backgroundColor: '#f7f7fa',
                    maxHeight: '300px',
                    overflow: 'auto'
                  }}
                >
                  <pre style={{ 
                    margin: 0, 
                    whiteSpace: 'pre-wrap', 
                    fontSize: '12px',
                    fontFamily: 'monospace'
                  }}>
                    {result.stdout}
                  </pre>
                </Panel>
              </div>
            )}

            {result.stderr && (
              <div>
                <strong>⚠️ Errores (stderr):</strong>
                <Panel 
                  bordered 
                  style={{ 
                    marginTop: '8px', 
                    backgroundColor: '#fff3f3',
                    maxHeight: '300px',
                    overflow: 'auto'
                  }}
                >
                  <pre style={{ 
                    margin: 0, 
                    whiteSpace: 'pre-wrap', 
                    fontSize: '12px', 
                    color: '#d9534f',
                    fontFamily: 'monospace'
                  }}>
                    {result.stderr}
                  </pre>
                </Panel>
              </div>
            )}
          </Panel>
        )}
      </Content>

      <footer style={{ textAlign: 'center', marginTop: '40px', color: '#999', fontSize: '12px' }}>
        <p>MVP Local • No exponer públicamente sin autenticación</p>
      </footer>
    </Container>
  )
}

export default App
