import { useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Stat, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { qty, toNumber, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

export function Calidad({ notify }) {
  const data = useFetch('/api/quality');
  const lots = useFetch('/api/inventory');
  const [form, setForm] = useState({ lot_id: '', quality_percent: '', cupping_score: '', cupping_notes: '', notes: '', moisture_percent: '' });
  const [error, setError] = useState('');
  const reference = data.data?.reference;
  const selected = (lots.data?.lots || []).find((lot) => String(lot.id) === String(form.lot_id));

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/quality', {
        ...form,
        quality_percent: toNumber(form.quality_percent),
        cupping_score: form.cupping_score === '' ? null : toNumber(form.cupping_score),
        moisture_percent: form.moisture_percent === '' ? null : toNumber(form.moisture_percent),
      });
      setForm({ lot_id: '', quality_percent: '', cupping_score: '', cupping_notes: '', notes: '', moisture_percent: '' });
      data.reload();
      notify('Análisis de calidad guardado.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page
      eyebrow="Laboratorio"
      title="Análisis de calidad"
      description="La catación y el porcentaje de calidad se registran sobre un lote que ya existe en inventario."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/quality?format=pdf', 'calidad.pdf')} onExcel={() => downloadFile('/api/exports/quality?format=xlsx', 'calidad.xlsx')} />}
    >
      {reference && (
        <div className="grid gap-4 md:grid-cols-3">
          <Stat label="Trilla" value={`${qty(reference.trilla.available_qq, 3)} qq`} detail={`${qty(reference.trilla.available_lb, 2)} lb disponibles`} />
          <Stat label="Tostado" value={`${qty(reference.tostado.available_qq, 3)} qq`} detail={`${qty(reference.tostado.available_lb, 2)} lb disponibles`} />
          <Stat label="Almacenamiento" value={`${qty(reference.almacenamiento.available_qq, 3)} qq`} detail={`${qty(reference.almacenamiento.available_lb, 2)} lb disponibles`} />
        </div>
      )}
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="Lote de inventario">
          <select className="field" value={form.lot_id} onChange={(event) => setForm({ ...form, lot_id: event.target.value })} required>
            <option value="">Seleccione</option>
            {(lots.data?.lots || []).filter((lot) => lot.active).map((lot) => <option key={lot.id} value={lot.id}>{lot.lot_code} · {lot.variety_name} · {lot.stage}</option>)}
          </select>
        </Field>
        <Field label="Calidad %"><input className="field" value={form.quality_percent} onChange={(event) => setForm({ ...form, quality_percent: event.target.value })} required /></Field>
        <Field label="Catación"><input className="field" value={form.cupping_score} onChange={(event) => setForm({ ...form, cupping_score: event.target.value })} placeholder="Puntaje" /></Field>
        <Field label="Humedad %"><input className="field" value={form.moisture_percent} onChange={(event) => setForm({ ...form, moisture_percent: event.target.value })} /></Field>
        <Field label="Notas de cata"><textarea className="field min-h-24" value={form.cupping_notes} onChange={(event) => setForm({ ...form, cupping_notes: event.target.value })} /></Field>
        <Field label="Notas técnicas"><textarea className="field min-h-24" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
        {selected && <p className="text-sm text-muted md:col-span-2">Lote {selected.lot_code}: proceso {selected.process_name || '—'}, existencia {qty(selected.available_qq, 3)} qq, etapa {selected.stage}.</p>}
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Guardar análisis</button>
        </div>
      </form>
      <Table
        columns={[
          { key: 'date', header: 'Fecha', render: (row) => when(row.created_at) },
          { key: 'lot', header: 'Lote', render: (row) => row.lot_code },
          { key: 'quality', header: 'Calidad', render: (row) => `${qty(row.quality_percent, 2)} %` },
          { key: 'cup', header: 'Catación', render: (row) => row.cupping_score ?? '—' },
          { key: 'notes', header: 'Notas', render: (row) => row.cupping_notes || row.notes || '—' },
        ]}
        rows={data.data?.analyses || []}
      />
    </Page>
  );
}
