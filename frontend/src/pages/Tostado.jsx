import { useState } from 'react';
import { ScaleReadout } from '../components/ScalePanel';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { optionalNumber, qty, requiredNumber, toNumber, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Tostado({ notify }) {
  const lots = useFetch('/api/inventory?available=1');
  const formulas = useFetch('/api/formulas');
  const roasts = useFetch('/api/roasts');
  const [form, setForm] = useState({ shipment_number: '', lot_id: '', formula_id: '', weight_in_lb: '', weight_out_lb: '', moisture_percent: '', notes: '' });
  const [error, setError] = useState('');
  const weightIn = toNumber(form.weight_in_lb);
  const weightOut = toNumber(form.weight_out_lb);
  const roastMath = Number.isFinite(weightIn) && weightIn > 0 && Number.isFinite(weightOut)
    ? { loss: weightIn - weightOut, yieldPct: (weightOut / weightIn) * 100 }
    : null;

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      const created = await api.post('/api/roasts', {
        ...form,
        formula_id: form.formula_id || null,
        weight_in_lb: requiredNumber(form.weight_in_lb, 'El peso de entrada'),
        weight_out_lb: requiredNumber(form.weight_out_lb, 'El peso tostado'),
        moisture_percent: optionalNumber(form.moisture_percent, 'La humedad'),
      });
      notify(`Tueste ${created.shipment_number} registrado: ${qty(created.weight_out_qq, 3)} qq.`);
      setForm({ shipment_number: '', lot_id: '', formula_id: '', weight_in_lb: '', weight_out_lb: '', moisture_percent: '', notes: '' });
      roasts.reload();
      lots.reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Tueste"
      title="Tostado"
      description="Carga verde, descarga tostada y número de proceso de envío. La merma se calcula al escribir los pesos."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/roasts?format=pdf', 'tostado.pdf')} onExcel={() => downloadFile('/api/exports/roasts?format=xlsx', 'tostado.xlsx')} />}
    >
      <form className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]" onSubmit={save}>
        <div className="space-y-4">
          <Section title="Batch de tueste" hint="Número de envío, fórmula y lote de origen.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Número de proceso de envío"><input className="field" value={form.shipment_number} onChange={(event) => setForm({ ...form, shipment_number: event.target.value })} required /></Field>
              <Field label="Fórmula">
                <select className="field" value={form.formula_id} onChange={(event) => setForm({ ...form, formula_id: event.target.value })}>
                  <option value="">Sin fórmula</option>
                  {(formulas.data || []).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
                </select>
              </Field>
              <Field label="Lote de origen" className="md:col-span-2">
                <select className="field" value={form.lot_id} onChange={(event) => {
                  const lot = (lots.data?.lots || []).find((item) => String(item.id) === event.target.value);
                  setForm({ ...form, lot_id: event.target.value, weight_in_lb: lot ? String(lot.available_lb) : form.weight_in_lb });
                }} required>
                  <option value="">Seleccione</option>
                  {(lots.data?.lots || []).map((lot) => <option key={lot.id} value={lot.id}>{lot.lot_code} · {lot.variety_name} · {qty(lot.available_lb, 2)} lb</option>)}
                </select>
              </Field>
            </div>
          </Section>
          <Section title="Carga y descarga" hint="Pesos del batch, humedad y notas de perfil.">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Carga, peso de entrada (lb)"><input className="field tabular-nums" inputMode="decimal" value={form.weight_in_lb} onChange={(event) => setForm({ ...form, weight_in_lb: event.target.value })} required /></Field>
              <Field label="Descarga, peso tostado (lb)"><input className="field tabular-nums" inputMode="decimal" value={form.weight_out_lb} onChange={(event) => setForm({ ...form, weight_out_lb: event.target.value })} required /></Field>
              <Field label="Humedad del tostado %"><input className="field" inputMode="decimal" value={form.moisture_percent} onChange={(event) => setForm({ ...form, moisture_percent: event.target.value })} /></Field>
              <Field label="Notas de perfil"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Color, desarrollo, tiempo" /></Field>
            </div>
          </Section>
        </div>
        <Section title="Merma" hint="Pérdida de peso y rendimiento de este batch." className="lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-xl bg-pine text-white">
            <div className="px-5 pb-5 pt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Pérdida de peso</p>
              <p className="mt-3 text-5xl font-semibold leading-none tracking-tight tabular-nums">{roastMath ? qty(roastMath.loss, 3) : '—'}</p>
              <p className="mt-3 text-sm text-white/70">{roastMath ? 'libras' : 'Escriba carga y descarga.'}</p>
            </div>
            <div className="border-t border-white/15 px-5 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Rendimiento</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{roastMath ? `${qty(roastMath.yieldPct, 1)} %` : '—'}</p>
              <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                <div className="h-full rounded-full bg-gold" style={{ width: roastMath ? `${Math.min(100, Math.max(0, roastMath.yieldPct))}%` : '0%' }} />
              </div>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {roastMath && roastMath.loss < -0.0005 && <ErrorText>El peso tostado no puede superar la carga.</ErrorText>}
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary w-full" type="submit">Registrar tostado</button>
          </div>
        </Section>
      </form>
      <ScaleReadout captureLabel="Usar como peso tostado" onCapture={(weight) => { setForm((current) => ({ ...current, weight_out_lb: String(weight) })); notify('Peso tostado tomado de la báscula.'); }} />
      <div className="space-y-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Registro</p>
          <h2 className="mt-1 text-sm font-semibold text-ink">Tostados</h2>
        </div>
        <Table
          columns={[
            { key: 'shipment', header: 'Envío', render: (row) => <span className="font-medium text-ink">{row.shipment_number}</span> },
            { key: 'date', header: 'Fecha', render: (row) => when(row.roasted_at) },
            { key: 'from', header: 'Origen', render: (row) => row.source_code },
            { key: 'to', header: 'Tostado', render: (row) => row.output_code },
            { key: 'out', header: 'Peso', render: (row) => <span className="tabular-nums">{qty(row.weight_out_lb, 3)} lb · {qty(row.weight_out_qq, 3)} qq</span> },
            { key: 'yield', header: 'Rendimiento', render: (row) => <span className="font-medium tabular-nums text-pine">{qty(row.yield_percent, 2)} %</span> },
          ]}
          rows={roasts.data || []}
        />
      </div>
    </Page>
  );
}
