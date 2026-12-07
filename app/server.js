const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

// configuracion basica desde variables de entorno
const PORT = Number(process.env.PORT || 8080);
const APP_VERSION = process.env.APP_VERSION || 'v1';
const STRATEGY_NAME = process.env.STRATEGY_NAME || 'Argo Rollouts';

const VERSION_CONFIG = {
  v1: {
    version: 'v1',
    title: 'Version 1.0 - Estable',
    subtitle: 'Linea base operativa en produccion',
    theme: 'blue',
    status: 'healthy',
    httpCode: 200,
    features: [
      'Nucleo de servicio estable',
      'Balanceo inicial validado',
      'Sin errores registrados'
    ]
  },
  v2: {
    version: 'v2',
    title: 'Version 2.0 - Nueva Entrega',
    subtitle: 'Actualizacion progresiva validada correctamente',
    theme: 'green',
    status: 'healthy',
    httpCode: 200,
    features: [
      'Motor de respuesta optimizado',
      'Telemetria de nodo activa',
      'Despliegue progresivo verificado'
    ]
  },
  'v3-broken': {
    version: 'v3-broken',
    title: 'Version 3.0 - Fallo Critico',
    subtitle: 'Error simulado en servicio de negocio',
    theme: 'red',
    status: 'error',
    httpCode: 500,
    features: [
      'Fallo simulado de integridad',
      'Respuesta HTTP 500 en endpoint',
      'Requiere abortar y ejecutar rollback'
    ]
  }
};

// devuelve metadata segun version activa
function buildPayload() {
  const cfg = VERSION_CONFIG[APP_VERSION] || VERSION_CONFIG.v1;
  return {
    version: cfg.version,
    title: cfg.title,
    subtitle: cfg.subtitle,
    theme: cfg.theme,
    status: cfg.status,
    httpCode: cfg.httpCode,
    features: cfg.features,
    pod: os.hostname(),
    strategy: STRATEGY_NAME,
    timestamp: new Date().toISOString()
  };
}

// maneja peticiones entrantes del servicio
const server = http.createServer((req, res) => {
  res.setHeader('Connection', 'close');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const reqPath = (req.url || '/').split('?')[0];

  if (reqPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', version: APP_VERSION, pod: os.hostname() }));
    return;
  }

  const payload = buildPayload();

  if (reqPath === '/api/info') {
    res.writeHead(payload.httpCode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
    return;
  }

  if (reqPath === '/') {
    const htmlPath = path.join(__dirname, 'public', 'index.html');
    fs.readFile(htmlPath, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error interno al leer plantilla');
        return;
      }
      const injected = html.replace('__INITIAL_PAYLOAD__', JSON.stringify(payload));
      res.writeHead(payload.httpCode, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(injected);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Ruta no encontrada' }));
});

server.keepAliveTimeout = 0;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor escuchando en puerto ${PORT} version ${APP_VERSION}`);
});
