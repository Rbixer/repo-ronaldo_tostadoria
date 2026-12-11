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

  const modes = [
    ['simulator', 'Simulador'],
    ['agent', 'Agente COM'],
    ['webserial', `Web Serial${webSerialSupported() ? '' : ' (no disponible)'}`],
  ];
  const activeMode = modes.find(([value]) => value === mode)?.[1] || '';

  return (
    <div className="card overflow-hidden !p-0">
      <div className="relative bg-pine px-6 py-7 text-white sm:px-8">
        <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" aria-hidden="true" />
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cream">Peso en vivo</p>
            <p className="mt-2 text-sm text-white/70">{activeMode}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-[clamp(3.25rem,7vw,4.75rem)] font-semibold leading-none tracking-tight tabular-nums">
              {weight == null ? '—' : qty(weight, 3)}
            </p>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-cream/80">lb</p>
          </div>
        </div>
        <p className="mt-6 break-words border-t border-white/10 pt-4 text-sm leading-6 text-white/70">{message}</p>
      </div>
      <div className="space-y-5 bg-[#fbf6ee] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-3xl font-medium tracking-tight text-ink">Báscula</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Simulador para practicar, Web Serial en Chrome o Edge, o el agente COM si la pesa está en esta computadora.
            </p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Modo de báscula">
            {modes.map(([value, label]) => (
              <button key={value} type="button" className={mode === value ? 'btn-primary' : 'btn-ghost'} onClick={() => setMode(value)}>{label}</button>
            ))}
          </div>
        </div>
        <form className="grid gap-3 md:grid-cols-4" onSubmit={connect}>
          <label className="block md:col-span-2">
            <span className="label">Puerto</span>
            <input className="field tabular-nums" list="scale-ports" value={portPath} onChange={(event) => setPortPath(event.target.value)} placeholder="COM3 o /dev/tty.usbserial" disabled={mode !== 'agent'} />
            <datalist id="scale-ports">{ports.map((port) => <option key={port.path} value={port.path} />)}</datalist>
          </label>
          <label>
            <span className="label">Baudios</span>
            <input className="field tabular-nums" value={baudRate} onChange={(event) => setBaudRate(event.target.value)} />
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
      </div>
    </div>
  );
}
