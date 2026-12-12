import { parseScaleChunk } from './parse.js';

let port = null;
let reader = null;
let reading = false;
const snapshot = {
  connected: false,
  weightLb: null,
  message: 'Web Serial desconectado.',
};

function publish(partial) {
  Object.assign(snapshot, partial);
}

export function webSerialSnapshot() {
  return { ...snapshot, connected: Boolean(port) && reading };
}

export function webSerialSupported() {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export async function openWebSerial({ baudRate = 9600, unit = 'lb', onReading, onError }) {
  if (!webSerialSupported()) {
    throw new Error('Web Serial solo está disponible en Chrome o Edge, con el sitio en localhost o HTTPS.');
  }
  await closeWebSerial();
  port = await navigator.serial.requestPort();
  await port.open({ baudRate: Number(baudRate) || 9600 });
  reader = port.readable.getReader();
  reading = true;
  const decoder = new TextDecoder();
  let buffer = '';
  (async () => {
    try {
      while (reading) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const parsed = parseScaleChunk(line, unit);
          if (!parsed) continue;
          publish({ weightLb: parsed.weightLb, message: `Web Serial activo. Trama: ${parsed.raw}` });
          onReading?.(parsed);
        }
      }
    } catch (error) {
      if (reading) onError?.(error);
    }
  })();
  publish({ connected: true, message: 'Puerto concedido por el navegador. Esperando tramas de la báscula.' });
  return port;
}

export async function closeWebSerial() {
  reading = false;
  try {
    await reader?.cancel();
  } catch {
    /* el puerto puede ya estar cerrado */
  }
  reader = null;
  try {
    await port?.close();
  } catch {
    /* sin puerto abierto */
  }
  port = null;
  publish({ connected: false, weightLb: null, message: 'Web Serial desconectado.' });
}
