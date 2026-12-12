import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { qty } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import { closeWebSerial, openWebSerial, webSerialSnapshot, webSerialSupported } from '../scale/webSerial';

const MODES = [
  ['simulator', 'Simulador'],
  ['agent', 'Agente COM'],
  ['webserial', 'Web Serial'],
];

export function ScaleReadout({ onCapture, captureLabel = 'Usar este peso' }) {
  const settings = useFetch('/api/settings');
  const mode = settings.data?.scale_mode || 'simulator';
  const [weight, setWeight] = useState(null);
  const [message, setMessage] = useState('Leyendo la báscula…');

  useEffect(() => {
    let stop = false;
    async function tick() {
      try {
        if (mode === 'webserial') {
          const state = webSerialSnapshot();
          if (!stop) {
            setWeight(state.connected ? state.weightLb : null);
            setMessage(state.message);
          }
          return;
        }
        const state = await api.get('/api/scale/status');
        if (stop) return;
        if (state.connected) {
          setWeight(state.weightLb);
          setMessage(state.message);
        } else {
          setWeight(null);
          setMessage(state.message || 'La báscula no está conectada.');
        }
      } catch {
        if (!stop) setMessage('No se pudo leer la báscula.');
      }
    }
    tick();
    const timer = setInterval(tick, 800);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [mode]);

  const modeLabel = MODES.find(([value]) => value === mode)?.[1] || 'Báscula';

  return (
    <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Peso en vivo · {modeLabel}</p>
        <p className="mt-1 font-display text-4xl font-medium tabular-nums tracking-tight text-ink">
          {weight == null ? '—' : qty(weight, 3)}
          <span className="ml-2 text-base font-medium text-muted">lb</span>
        </p>
        <p className="mt-1 text-sm text-muted">{message}</p>
      </div>
      <button className="btn-primary" type="button" disabled={weight == null} onClick={() => onCapture(weight)}>{captureLabel}</button>
    </div>
  );
}

export function ScaleSetup({ notify }) {
  const settings = useFetch('/api/settings');
  const [form, setForm] = useState(null);
  const [ports, setPorts] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!settings.data) return;
    setForm({
      scale_mode: settings.data.scale_mode || 'simulator',
      scale_port: settings.data.scale_port || '',
      scale_baud: settings.data.scale_baud || 9600,
      scale_unit: settings.data.scale_unit || 'lb',
    });
  }, [settings.data]);

  useEffect(() => {
    api.get('/api/scale/ports').then((data) => setPorts(data.ports || [])).catch(() => setPorts([]));
  }, []);

  useEffect(() => {
    if (!form) return undefined;
    const timer = setInterval(() => {
      if (form.scale_mode === 'webserial') {
        setStatus(webSerialSnapshot().message);
        return;
      }
      api.get('/api/scale/status').then((state) => setStatus(state.message)).catch(() => {});
    }, 1000);
    return () => clearInterval(timer);
  }, [form?.scale_mode]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.patch('/api/settings', {
        scale_mode: form.scale_mode,
        scale_port: form.scale_port,
        scale_baud: Number(form.scale_baud),
        scale_unit: form.scale_unit,
      });
      if (form.scale_mode === 'webserial') {
        await openWebSerial({
          baudRate: form.scale_baud,
          unit: form.scale_unit,
          onError: (err) => setStatus(err.message),
        });
        setStatus(webSerialSnapshot().message);
      } else {
        await closeWebSerial();
        const state = await api.post('/api/scale/connect', {
          mode: form.scale_mode,
          portPath: form.scale_port,
          baudRate: Number(form.scale_baud),
          unit: form.scale_unit,
        });
        setStatus(state.message);
      }
      settings.reload();
      notify('Báscula configurada.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    await closeWebSerial();
    const state = await api.post('/api/scale/disconnect').catch(() => null);
    setStatus(state?.message || 'Báscula desconectada.');
  }

  if (!form) return null;

  return (
    <form className="card" onSubmit={save}>
      <div className="border-b border-edge pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Báscula</p>
        <h2 className="mt-2 text-lg font-semibold tracking-tight text-ink">Conexión de la pesa</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
          El puerto, los baudios y el modo se definen aquí. Ingreso y tostado solo leen el peso que queda conectado.
        </p>
      </div>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Modo de báscula">
        {MODES.map(([value, label]) => (
          <button key={value} type="button" className={form.scale_mode === value ? 'btn-primary' : 'btn-ghost'} onClick={() => setForm({ ...form, scale_mode: value })}>
            {label}{value === 'webserial' && !webSerialSupported() ? ' (no disponible)' : ''}
          </button>
        ))}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <label className="block md:col-span-1">
          <span className="label">Puerto</span>
          <input className="field tabular-nums" list="scale-ports" value={form.scale_port} onChange={(event) => setForm({ ...form, scale_port: event.target.value })} placeholder="COM3 o /dev/ttyUSB0" disabled={form.scale_mode !== 'agent'} />
          <datalist id="scale-ports">{ports.map((port) => <option key={port.path} value={port.path} />)}</datalist>
        </label>
        <label>
          <span className="label">Baudios</span>
          <input className="field tabular-nums" value={form.scale_baud} onChange={(event) => setForm({ ...form, scale_baud: event.target.value })} />
        </label>
        <label>
          <span className="label">Unidad de la pesa</span>
          <select className="field" value={form.scale_unit} onChange={(event) => setForm({ ...form, scale_unit: event.target.value })}>
            <option value="lb">Libras</option>
            <option value="kg">Kilogramos</option>
          </select>
        </label>
      </div>
      {status && <p className="mt-4 text-sm text-muted">{status}</p>}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button className="btn-ghost" type="button" onClick={disconnect}>Desconectar</button>
        <button className="btn-primary" disabled={busy} type="submit">{busy ? 'Conectando…' : 'Guardar y conectar'}</button>
      </div>
    </form>
  );
}
