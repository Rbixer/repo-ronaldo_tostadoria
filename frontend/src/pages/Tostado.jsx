import { useState } from 'react';
import { ScalePanel } from '../components/ScalePanel';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { qty, toNumber, when } from '../lib/format';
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
        weight_in_lb: toNumber(form.weight_in_lb),
        weight_out_lb: toNumber(form.weight_out_lb),
        moisture_percent: form.moisture_percent === '' ? null : toNumber(form.moisture_percent),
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
      <form className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]" onSubmit={save}>
        <Section title="Batch de tueste">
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
            <Field label="Carga, peso de entrada (lb)"><input className="field tabular-nums" inputMode="decimal" value={form.weight_in_lb} onChange={(event) => setForm({ ...form, weight_in_lb: event.target.value })} required /></Field>
            <Field label="Descarga, peso tostado (lb)"><input className="field tabular-nums" inputMode="decimal" value={form.weight_out_lb} onChange={(event) => setForm({ ...form, weight_out_lb: event.target.value })} required /></Field>
            <Field label="Humedad del tostado %"><input className="field" inputMode="decimal" value={form.moisture_percent} onChange={(event) => setForm({ ...form, moisture_percent: event.target.value })} /></Field>
            <Field label="Notas de perfil"><input className="field" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Color, desarrollo, tiempo" /></Field>
          </div>
        </Section>
        <Section title="Merma">
          <div className="space-y-4">
            <div className="rounded-xl bg-canvas px-4 py-4">
              <p className="text-xs text-muted">Pérdida de peso</p>
              <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-ink">{roastMath ? `${qty(roastMath.loss, 3)} lb` : '—'}</p>
              <p className="mt-1 text-sm text-muted">{roastMath ? `${qty(roastMath.yieldPct, 1)} % de rendimiento` : 'Escriba carga y descarga.'}</p>
            </div>
            {roastMath && roastMath.loss < -0.0005 && <ErrorText>El peso tostado no puede superar la carga.</ErrorText>}
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary w-full" type="submit">Registrar tostado</button>
          </div>
        </Section>
      </form>
      <ScalePanel captureLabel="Usar como peso tostado" onCapture={(weight) => { setForm((current) => ({ ...current, weight_out_lb: String(weight) })); notify('Peso tostado tomado de la báscula.'); }} />
      <Table
        columns={[
          { key: 'shipment', header: 'Envío', render: (row) => row.shipment_number },
          { key: 'date', header: 'Fecha', render: (row) => when(row.roasted_at) },
          { key: 'from', header: 'Origen', render: (row) => row.source_code },
          { key: 'to', header: 'Tostado', render: (row) => row.output_code },
          { key: 'out', header: 'Peso', render: (row) => `${qty(row.weight_out_lb, 3)} lb · ${qty(row.weight_out_qq, 3)} qq` },
          { key: 'yield', header: 'Rendimiento', render: (row) => `${qty(row.yield_percent, 2)} %` },
        ]}
        rows={roasts.data || []}
      />
    </Page>
  );
}
