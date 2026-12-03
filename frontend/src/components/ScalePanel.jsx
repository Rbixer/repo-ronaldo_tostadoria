import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { qty } from '../lib/format';
import { closeWebSerial, openWebSerial, webSerialSupported } from '../scale/webSerial';

export function ScalePanel({ onCapture, captureLabel = 'Usar este peso' }) {
  const [mode, setMode] = useState('simulator');
  const [portPath, setPortPath] = useState('');
  const [baudRate, setBaudRate] = useState(9600);
  const [unit, setUnit] = useState('lb');
  const [weight, setWeight] = useState(null);
  const [message, setMessage] = useState('La báscula está desconectada.');
  const [ports, setPorts] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/api/scale/ports').then((data) => setPorts(data.ports || [])).catch(() => setPorts([]));
    return () => {
      closeWebSerial();
    };
  }, []);

  useEffect(() => {
    if (mode === 'webserial') return undefined;
    const timer = setInterval(() => {
      api.get('/api/scale/status').then((state) => {
        if (state.connected && state.mode === mode) {
          setWeight(state.weightLb);
          setMessage(state.message);
        }
      }).catch(() => {});
    }, 800);
    return () => clearInterval(timer);
  }, [mode]);

  async function connect(event) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === 'webserial') {
        await openWebSerial({
          baudRate,
          unit,
          onReading: (reading) => {
            setWeight(reading.weightLb);
            setMessage(`Web Serial activo. Trama: ${reading.raw}`);
          },
          onError: (error) => setMessage(error.message),
        });
        setMessage('Puerto concedido por el navegador. Esperando tramas de la báscula.');
      } else {
        const state = await api.post('/api/scale/connect', { mode, portPath, baudRate: Number(baudRate), unit });
        setWeight(state.weightLb);
        setMessage(state.message);
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    await closeWebSerial();
    const state = await api.post('/api/scale/disconnect').catch(() => null);
    setWeight(null);
    setMessage(state?.message || 'Báscula desconectada.');
  }

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-sm font-semibold text-ink">Báscula</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Simulador para practicar, Web Serial en Chrome o Edge, o el agente COM si la pesa está en esta computadora.
          </p>
        </div>
        <div className="min-w-36 rounded-xl bg-ink px-4 py-3 text-white">
          <p className="text-xs text-white/55">Peso en vivo</p>
          <p className="text-2xl font-semibold tabular-nums">{weight == null ? '—' : qty(weight, 3)}</p>
          <p className="text-xs text-white/55">lb</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {[
          ['simulator', 'Simulador'],
          ['agent', 'Agente COM'],
          ['webserial', `Web Serial${webSerialSupported() ? '' : ' (no disponible)'}`],
        ].map(([value, label]) => (
          <button key={value} type="button" className={mode === value ? 'btn-primary' : 'btn-ghost'} onClick={() => setMode(value)}>{label}</button>
        ))}
      </div>
      <form className="grid gap-3 md:grid-cols-4" onSubmit={connect}>
        <label className="block md:col-span-2">
          <span className="label">Puerto</span>
          <input className="field" list="scale-ports" value={portPath} onChange={(event) => setPortPath(event.target.value)} placeholder="COM3 o /dev/tty.usbserial" disabled={mode !== 'agent'} />
          <datalist id="scale-ports">{ports.map((port) => <option key={port.path} value={port.path} />)}</datalist>
        </label>
        <label>
          <span className="label">Baudios</span>
          <input className="field" value={baudRate} onChange={(event) => setBaudRate(event.target.value)} />
        </label>
        <label>
          <span className="label">Unidad de la pesa</span>
          <select className="field" value={unit} onChange={(event) => setUnit(event.target.value)}>
            <option value="lb">Libras</option>
            <option value="kg">Kilogramos</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-2 md:col-span-4">
          <button className="btn-gold" disabled={busy} type="submit">{busy ? 'Conectando…' : 'Conectar'}</button>
          <button className="btn-ghost" type="button" onClick={disconnect}>Desconectar</button>
          <button className="btn-primary" type="button" disabled={weight == null} onClick={() => onCapture(weight)}>{captureLabel}</button>
        </div>
      </form>
      <p className="mt-3 text-sm text-muted">{message}</p>
    </div>
  );
}
