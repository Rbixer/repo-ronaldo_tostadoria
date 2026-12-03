import { parseScaleChunk } from './parse.js';

/**
 * Capa aislada de la báscula.
 * El navegador no debe mezclar esta lógica con los formularios.
 *
 * Modos:
 * - simulator: peso de práctica, sin hardware.
 * - agent: este proceso abre el puerto COM/serial con el paquete opcional `serialport`.
 * La Web Serial API vive en el frontend (`frontend/src/scale`) y no pasa por aquí.
 */
const state = {
  mode: 'simulator',
  connected: false,
  portPath: null,
  baudRate: 9600,
  unit: 'lb',
  weightLb: null,
  raw: '',
  updatedAt: null,
  message: 'Báscula desconectada.',
  timer: null,
  port: null,
  buffer: '',
  base: 120,
};

function snapshot() {
  return {
    mode: state.mode,
    connected: state.connected,
    portPath: state.portPath,
    baudRate: state.baudRate,
    unit: state.unit,
    weightLb: state.weightLb,
    raw: state.raw,
    updatedAt: state.updatedAt,
    message: state.message,
    webSerial: 'Chrome o Edge, mediante Web Serial API en el formulario de ingreso.',
    agent: 'Servicio Node de este backend, con el paquete opcional serialport, en el equipo donde está el puerto COM.',
  };
}

function applyReading(raw, unit) {
  const parsed = parseScaleChunk(raw, unit || state.unit);
  if (!parsed) return;
  state.weightLb = parsed.weightLb;
  state.raw = parsed.raw;
  state.updatedAt = new Date().toISOString();
}

async function stopHardware() {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
  if (state.port) {
    const port = state.port;
    state.port = null;
    await new Promise((resolve) => {
      port.close(() => resolve());
    });
  }
  state.buffer = '';
}

export async function disconnectScale() {
  await stopHardware();
  state.connected = false;
  state.message = 'Báscula desconectada.';
  return snapshot();
}

export async function connectScale({ mode = 'simulator', portPath, baudRate = 9600, unit = 'lb' } = {}) {
  await stopHardware();
  state.mode = mode;
  state.unit = unit === 'kg' ? 'kg' : 'lb';
  state.baudRate = Number(baudRate) || 9600;
  state.portPath = portPath || null;
  state.connected = false;

  if (mode === 'simulator') {
    state.connected = true;
    state.base = 80 + Math.random() * 80;
    state.message = 'Simulador activo. No hay una báscula física conectada.';
    const tick = () => {
      state.base = Math.max(0.2, state.base + (Math.random() - 0.48) * 0.35);
      const shown = state.unit === 'kg' ? (state.base * 0.45359237).toFixed(2) + ' kg' : state.base.toFixed(2) + ' lb';
      applyReading(shown, state.unit);
    };
    tick();
    state.timer = setInterval(tick, 700);
    state.timer.unref();
    return snapshot();
  }

  if (mode !== 'agent') {
    state.message = 'Modo no soportado por el agente. Use simulator, agent o Web Serial en el navegador.';
    return snapshot();
  }

  if (!portPath) {
    state.message = 'Indique el puerto COM, por ejemplo COM3 o /dev/tty.usbserial-0001.';
    return snapshot();
  }

  let SerialPort;
  try {
    ({ SerialPort } = await import('serialport'));
  } catch {
    state.message = 'El paquete opcional serialport no está instalado. En el equipo de la báscula ejecute: npm install serialport --prefix backend';
    return snapshot();
  }

  await new Promise((resolve, reject) => {
    const port = new SerialPort({ path: portPath, baudRate: state.baudRate, autoOpen: false });
    port.open((error) => {
      if (error) {
        reject(error);
        return;
      }
      state.port = port;
      resolve();
    });
  }).catch((error) => {
    state.connected = false;
    state.message = `No se pudo abrir ${portPath}: ${error.message}`;
  });

  if (!state.port) return snapshot();

  state.connected = true;
  state.message = `Leyendo ${portPath} a ${state.baudRate} baudios.`;
  state.port.on('data', (chunk) => {
    state.buffer += chunk.toString('utf8');
    const lines = state.buffer.split(/\r?\n/);
    state.buffer = lines.pop() ?? '';
    for (const line of lines) applyReading(line, state.unit);
  });
  state.port.on('error', (error) => {
    state.message = error.message;
  });
  return snapshot();
}

export function getScaleState() {
  return snapshot();
}

export async function listSerialPorts() {
  try {
    const { SerialPort } = await import('serialport');
    const ports = await SerialPort.list();
    return {
      available: true,
      ports: ports.map((port) => ({
        path: port.path,
        manufacturer: port.manufacturer || '',
        serialNumber: port.serialNumber || '',
      })),
    };
  } catch {
    return {
      available: false,
      ports: [],
      message: 'serialport no está instalado o no hay puertos visibles para este proceso. Puede usar el simulador o Web Serial desde Chrome/Edge.',
    };
  }
}
