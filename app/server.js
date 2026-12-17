const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

// configuracion basica desde variables de entorno
const PORT = Number(process.env.PORT || 8080);
const APP_VERSION = process.env.APP_VERSION || 'v1';
const STRATEGY_NAME = process.env.STRATEGY_NAME || 'Argo Rollouts';
const ENV_COLOR = (process.env.APP_COLOR || '').trim().toLowerCase();
const ENV_TITLE = (process.env.APP_TITLE || '').trim();
const ENV_SUBTITLE = (process.env.APP_SUBTITLE || '').trim();
const ENV_LATENCY_MS = clampNumber(process.env.APP_LATENCY_MS, 0, 10000, 0);
const ENV_ERROR_RATE = clampNumber(process.env.APP_ERROR_RATE, 0, 100, 0);

const COLOR_MAP = {
  blue: '#0099ff',
  green: '#10b981',
  red: '#ef4444',
  yellow: '#facc15',
  orange: '#f97316',
  purple: '#a855f7',
  cyan: '#06b6d4',
  pink: '#ec4899'
};

function clampNumber(val, min, max, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function resolveColor(colorInput, fallbackTheme) {
  if (!colorInput) {
    return {
      name: fallbackTheme,
      hex: COLOR_MAP[fallbackTheme] || COLOR_MAP.blue
    };
  }
  if (COLOR_MAP[colorInput]) {
    return { name: colorInput, hex: COLOR_MAP[colorInput] };
  }
  if (/^#[0-9a-f]{3,8}$/i.test(colorInput)) {
    return { name: colorInput, hex: colorInput };
  }
  return {
    name: fallbackTheme,
    hex: COLOR_MAP[fallbackTheme] || COLOR_MAP.blue
  };
}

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

// devuelve metadata segun version activa y variables opcionales
function buildPayload(overrides = {}) {
  const cfg = VERSION_CONFIG[APP_VERSION] || {
    version: APP_VERSION,
    title: `Version ${APP_VERSION} - Personalizada`,
    subtitle: 'Despliegue progresivo activo',
    theme: 'yellow',
    status: 'healthy',
    httpCode: 200,
    features: [
      `Imagen personalizada ${APP_VERSION}`,
      'Telemetria de nodo activa',
      'Despliegue progresivo verificado'
    ]
  };

  const resolvedColor = resolveColor(ENV_COLOR, cfg.theme);
  const simulatedError = Boolean(overrides.simulatedError);
  const httpCode = simulatedError ? 500 : cfg.httpCode;
  const status = httpCode >= 500 ? 'error' : cfg.status;

  return {
    version: cfg.version,
    title: ENV_TITLE || cfg.title,
    subtitle: ENV_SUBTITLE || cfg.subtitle,
    theme: resolvedColor.name,
    colorHex: resolvedColor.hex,
    status,
    httpCode,
    simulatedError,
    latencyMs: overrides.latencyMs || 0,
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
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const reqPath = parsedUrl.pathname;

  if (reqPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ status: 'ok', version: APP_VERSION, pod: os.hostname() }));
    return;
  }

  if (reqPath === '/api/info') {
    const reqLatency = clampNumber(parsedUrl.searchParams.get('simLatency'), 0, 10000, ENV_LATENCY_MS);
    const reqErrorRate = clampNumber(parsedUrl.searchParams.get('simError'), 0, 100, ENV_ERROR_RATE);

    const respond = () => {
      const triggeredSimError = reqErrorRate > 0 && Math.random() * 100 < reqErrorRate;
      const payload = buildPayload({
        latencyMs: reqLatency,
        simulatedError: triggeredSimError
      });
      res.writeHead(payload.httpCode, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
    };

    if (reqLatency > 0) {
      setTimeout(respond, reqLatency);
    } else {
      respond();
    }
    return;
  }

  if (reqPath === '/') {
    const payload = buildPayload();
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
