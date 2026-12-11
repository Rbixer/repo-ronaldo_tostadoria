import { useState } from 'react';
import { Badge, DownloadButtons, ErrorText, Field, Page, Section, Stat, Table, ownershipTone } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { optionalNumber, qty, requiredNumber, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const STAGES = {
  pergamino: 'Pergamino',
  trilla: 'Trilla',
  tostado: 'Tostado',
  almacenamiento: 'Almacenamiento',
};

function stageLabel(value) {
  return STAGES[value] || value || '—';
}

function ownershipLabel(value) {
  if (value === 'maquila') return 'Maquila';
  if (value === 'propio') return 'Propio';
  return value || '—';
}

function clip(text, max = 110) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (!value) return '';
  if (value.length <= max) return value;
  return `${value.slice(0, max).trim()}…`;
}

function scoreText(value) {
  if (value == null || value === '') return '—';
  return qty(value, 2);
}

export function Calidad({ notify }) {
  const data = useFetch('/api/quality');
  const lots = useFetch('/api/inventory');
  const [form, setForm] = useState({ lot_id: '', quality_percent: '', cupping_score: '', cupping_notes: '', notes: '', moisture_percent: '' });
  const [error, setError] = useState('');
  const reference = data.data?.reference;
  const analyses = data.data?.analyses || [];
  const latest = analyses[0];
  const selected = (lots.data?.lots || []).find((lot) => String(lot.id) === String(form.lot_id));

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/api/quality', {
        ...form,
        quality_percent: requiredNumber(form.quality_percent, 'El porcentaje de calidad'),
        cupping_score: optionalNumber(form.cupping_score, 'La catación'),
        moisture_percent: optionalNumber(form.moisture_percent, 'La humedad'),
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
      description="La catación y el porcentaje de calidad se registran sobre un lote que ya existe en inventario. La referencia muestra trilla, tostado y almacenamiento."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/quality?format=pdf', 'calidad.pdf')} onExcel={() => downloadFile('/api/exports/quality?format=xlsx', 'calidad.xlsx')} />}
    >
      {reference && (
        <section className="overflow-hidden rounded-2xl border border-edge bg-white shadow-card">
          <div className="bg-pine px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">Referencia de existencias</p>
            <h2 className="mt-1 text-lg font-semibold text-white">Trilla, tostado y almacenamiento</h2>
          </div>
          <div className="grid gap-4 p-4 md:grid-cols-3 md:p-5">
            <Stat label="Trilla" value={`${qty(reference.trilla.available_qq, 3)} qq`} detail={`${qty(reference.trilla.available_lb, 2)} lb disponibles`} />
            <Stat label="Tostado" value={`${qty(reference.tostado.available_qq, 3)} qq`} detail={`${qty(reference.tostado.available_lb, 2)} lb disponibles`} />
            <Stat label="Almacenamiento" value={`${qty(reference.almacenamiento.available_qq, 3)} qq`} detail={`${qty(reference.almacenamiento.available_lb, 2)} lb disponibles`} />
          </div>
        </section>
      )}

      {latest && (
        <div className="grid gap-4 md:grid-cols-2">
          <Stat
            label="Último porcentaje"
            value={`${qty(latest.quality_percent, 2)} %`}
            detail={`${latest.lot_code} · ${when(latest.created_at)}`}
          />
          <Stat
            label="Última catación"
            value={scoreText(latest.cupping_score)}
            detail={clip(latest.cupping_notes || latest.notes) || 'Sin notas de cata'}
          />
        </div>
      )}

      <form className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]" onSubmit={save}>
        <Section title="Porcentaje y catación" hint="Estos dos valores identifican el análisis.">
          <div className="space-y-4">
            <div className="rounded-2xl bg-pine px-5 py-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Calidad</p>
              <p className="mt-3 truncate text-5xl font-medium leading-none tracking-tight tabular-nums">
                {form.quality_percent === '' ? '—' : form.quality_percent}
                <span className="ml-1 text-lg font-medium text-white/70">%</span>
              </p>
            </div>
            <Field label="Calidad %">
              <input className="field tabular-nums" inputMode="decimal" value={form.quality_percent} onChange={(event) => setForm({ ...form, quality_percent: event.target.value })} required />
            </Field>
            <div className="rounded-2xl border border-[#e4d0a4] bg-[#fbf6ea] px-5 py-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Catación</p>
              <p className="mt-3 truncate text-5xl font-medium leading-none tracking-tight tabular-nums text-ink">{form.cupping_score === '' ? '—' : form.cupping_score}</p>
            </div>
            <Field label="Catación">
              <input className="field tabular-nums" inputMode="decimal" value={form.cupping_score} onChange={(event) => setForm({ ...form, cupping_score: event.target.value })} placeholder="Puntaje" />
            </Field>
          </div>
        </Section>
        <Section title="Datos del lote" hint="El análisis se guarda sobre un lote que ya está en inventario.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Lote de inventario" className="md:col-span-2">
              <select className="field" value={form.lot_id} onChange={(event) => setForm({ ...form, lot_id: event.target.value })} required>
                <option value="">Seleccione</option>
                {(lots.data?.lots || []).filter((lot) => lot.active).map((lot) => (
                  <option key={lot.id} value={lot.id}>{lot.lot_code} · {lot.variety_name} · {stageLabel(lot.stage)}</option>
                ))}
              </select>
            </Field>
            {selected && (
              <div className="rounded-xl border border-edge bg-canvas px-4 py-3 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">Lote {selected.lot_code}</p>
                  <Badge tone={ownershipTone(selected.ownership)}>{ownershipLabel(selected.ownership)}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">
                  Proceso {selected.process_name || '—'}, existencia {qty(selected.available_qq, 3)} qq, etapa {stageLabel(selected.stage)}.
                </p>
              </div>
            )}
            <Field label="Humedad %" className="md:col-span-2">
              <input className="field tabular-nums" inputMode="decimal" value={form.moisture_percent} onChange={(event) => setForm({ ...form, moisture_percent: event.target.value })} />
            </Field>
            <Field label="Notas de cata">
              <textarea className="field min-h-24" value={form.cupping_notes} onChange={(event) => setForm({ ...form, cupping_notes: event.target.value })} />
            </Field>
            <Field label="Notas técnicas">
              <textarea className="field min-h-24" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </Field>
            <div className="space-y-3 md:col-span-2">
              <ErrorText>{error}</ErrorText>
              <button className="btn-primary" type="submit">Guardar análisis</button>
            </div>
          </div>
        </Section>
      </form>

      <Table
        columns={[
          { key: 'date', header: 'Fecha', render: (row) => when(row.created_at) },
          {
            key: 'lot',
            header: 'Lote',
            render: (row) => (
              <span className="block">
                <span className="font-semibold text-ink">{row.lot_code}</span>
                <span className="mt-0.5 block text-xs text-muted">{row.variety_name || '—'}</span>
              </span>
            ),
          },
          {
            key: 'quality',
            header: 'Calidad',
            render: (row) => <span className="text-base font-semibold tabular-nums text-pine">{qty(row.quality_percent, 2)} %</span>,
          },
          {
            key: 'cup',
            header: 'Catación',
            render: (row) => (
              <span className="inline-flex min-w-12 items-center justify-center rounded-full border border-gold/40 bg-canvas px-2.5 py-1 text-sm font-semibold tabular-nums text-ink">
                {scoreText(row.cupping_score)}
              </span>
            ),
          },
          {
            key: 'notes',
            header: 'Notas',
            render: (row) => <span className="block max-w-xs text-sm text-muted">{row.cupping_notes || row.notes || '—'}</span>,
          },
        ]}
        rows={analyses}
      />
    </Page>
  );
}
