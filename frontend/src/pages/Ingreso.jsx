import { useMemo, useState } from 'react';
import { ScaleReadout } from '../components/ScalePanel';
import { Badge, DownloadButtons, ErrorText, Field, Modal, Page, Section, Table, ownershipTone } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { optionalNumber, qty, requiredNumber, toNumber, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const empty = {
  is_maquila: false, client_id: '', producer_name: '', phone: '', ticket_number: '', variety_id: '',
  process_type_id: '', stage: 'pergamino', roast_mode: 'gramos', roast_grams: '', grind_percent: '',
  packaging_type_id: '', gross_lb: '', tare_lb: '0', moisture_percent: '', notes: '', scale_source: 'manual', com_port: '',
};

export function Ingreso({ notify }) {
  const catalogs = useFetch('/api/catalogs');
  const clients = useFetch('/api/clients');
  const intakes = useFetch('/api/intakes');
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null);
  const [newName, setNewName] = useState('');
  const [capacity, setCapacity] = useState('');
  const factor = catalogs.data?.settings?.qq_to_lb || 100;
  const net = useMemo(() => {
    const gross = toNumber(form.gross_lb);
    const tare = toNumber(form.tare_lb || 0);
    if (!Number.isFinite(gross) || !Number.isFinite(tare)) return null;
    return Math.max(0, gross - tare);
  }, [form.gross_lb, form.tare_lb]);

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...form,
        client_id: form.client_id || null,
        gross_lb: requiredNumber(form.gross_lb, 'El peso bruto'),
        tare_lb: String(form.tare_lb).trim() === '' ? 0 : requiredNumber(form.tare_lb, 'La tara'),
        roast_grams: form.roast_mode === 'gramos' ? requiredNumber(form.roast_grams, 'Los gramos de tueste') : null,
        grind_percent: form.roast_mode === 'molienda' ? requiredNumber(form.grind_percent, 'El porcentaje de molienda') : null,
        moisture_percent: optionalNumber(form.moisture_percent, 'La humedad'),
        is_maquila: Boolean(form.is_maquila),
      };
      const created = await api.post('/api/intakes', payload);
      notify(`Ingreso ${created.ticket_number} guardado: ${qty(created.net_qq, 3)} qq.`);
      setForm(empty);
      intakes.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addCatalog(event) {
    event.preventDefault();
    const path = modal === 'variety' ? '/api/varieties' : modal === 'process' ? '/api/processes' : '/api/packaging';
    const body = modal === 'packaging' ? { name: newName, capacity_lb: capacity } : { name: newName };
    try {
      const created = await api.post(path, body);
      await catalogs.reload();
      if (modal === 'variety') set('variety_id', created.id);
      if (modal === 'process') set('process_type_id', created.id);
      if (modal === 'packaging') set('packaging_type_id', created.id);
      setModal(null);
      setNewName('');
      setCapacity('');
      notify('Catálogo actualizado.');
    } catch (err) {
      setError(err.message);
    }
  }

  const varieties = catalogs.data?.varieties?.filter((item) => item.active) || [];
  const processes = catalogs.data?.processes?.filter((item) => item.active) || [];
  const packaging = catalogs.data?.packaging?.filter((item) => item.active) || [];

  return (
    <Page
      eyebrow="Recepción"
      title="Ingreso"
      description="Café que entra a la tostaduría: verde o pergamino, con variedad, proceso, empaque y peso de báscula."
      actions={<DownloadButtons onPdf={() => downloadFile('/api/exports/intakes?format=pdf', 'ingresos.pdf')} onExcel={() => downloadFile('/api/exports/intakes?format=xlsx', 'ingresos.xlsx')} />}
    >
      <form className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,420px)]" onSubmit={save}>
        <div className="space-y-5">
          <Section title="Quién entrega" hint="La maquila queda separada del café propio en el inventario.">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-edge bg-canvas px-4 py-3.5 transition has-[:checked]:border-gold has-[:checked]:bg-gold/10 md:col-span-2">
                <span className="text-sm font-medium text-ink">Servicio de maquila</span>
                <input className="h-4 w-4 shrink-0 accent-pine" type="checkbox" checked={form.is_maquila} onChange={(event) => set('is_maquila', event.target.checked)} />
              </label>
              {form.is_maquila && (
                <Field label="Cliente de la maquila" className="md:col-span-2">
                  <select className="field" value={form.client_id} onChange={(event) => set('client_id', event.target.value)}>
                    <option value="">Seleccione</option>
                    {(clients.data || []).filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
              )}
              <Field label="Productor o contacto"><input className="field" value={form.producer_name} onChange={(event) => set('producer_name', event.target.value)} /></Field>
              <Field label="Teléfono"><input className="field" value={form.phone} onChange={(event) => set('phone', event.target.value)} required /></Field>
              <Field label="No. de peso / ticket" hint="Si lo deja vacío, el sistema asigna el correlativo." className="md:col-span-2"><input className="field tabular-nums" value={form.ticket_number} onChange={(event) => set('ticket_number', event.target.value)} /></Field>
            </div>
          </Section>
          <Section title="El café">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Variedad">
                <div className="flex items-center gap-2">
                  <select className="field" value={form.variety_id} onChange={(event) => set('variety_id', event.target.value)} required>
                    <option value="">Seleccione</option>
                    {varieties.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  <button className="btn-ghost h-11 shrink-0" type="button" onClick={() => setModal('variety')}>Nueva</button>
                </div>
              </Field>
              <Field label="Proceso">
                <div className="flex items-center gap-2">
                  <select className="field" value={form.process_type_id} onChange={(event) => set('process_type_id', event.target.value)} required>
                    <option value="">Seleccione</option>
                    {processes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  <button className="btn-ghost h-11 shrink-0" type="button" onClick={() => setModal('process')}>Nuevo</button>
                </div>
              </Field>
              <Field label="Etapa al entrar">
                <select className="field" value={form.stage} onChange={(event) => set('stage', event.target.value)}>
                  <option value="pergamino">Pergamino</option>
                  <option value="trilla">Trilla</option>
                  <option value="tostado">Tostado</option>
                  <option value="almacenamiento">Almacenamiento</option>
                </select>
              </Field>
              <Field label="Humedad %"><input className="field tabular-nums" inputMode="decimal" value={form.moisture_percent} onChange={(event) => set('moisture_percent', event.target.value)} /></Field>
              <Field label="Pedido de tueste o molienda" className="border-t border-edge pt-4 md:col-span-2">
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
                  <select className="field" value={form.roast_mode} onChange={(event) => set('roast_mode', event.target.value)}>
                    <option value="gramos">Gramos de tueste</option>
                    <option value="molienda">Molienda %</option>
                  </select>
                  {form.roast_mode === 'gramos'
                    ? <input className="field text-base font-semibold tabular-nums" inputMode="decimal" placeholder="Gramos" value={form.roast_grams} onChange={(event) => set('roast_grams', event.target.value)} required />
                    : <input className="field text-base font-semibold tabular-nums" inputMode="decimal" placeholder="Porcentaje" value={form.grind_percent} onChange={(event) => set('grind_percent', event.target.value)} required />}
                </div>
              </Field>
              <Field label="Tipo de empaque" className="md:col-span-2">
                <div className="flex items-center gap-2">
                  <select className="field" value={form.packaging_type_id} onChange={(event) => set('packaging_type_id', event.target.value)} required>
                    <option value="">Seleccione</option>
                    {packaging.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                  <button className="btn-ghost h-11 shrink-0" type="button" onClick={() => setModal('packaging')}>Nuevo</button>
                </div>
              </Field>
            </div>
          </Section>
        </div>
        <Section title="Pesaje" className="relative overflow-hidden xl:sticky xl:top-6">
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gold" aria-hidden="true" />
          <div className="space-y-4">
            <div className="relative rounded-2xl bg-pine px-5 py-6 text-white ring-1 ring-inset ring-white/10">
              <span className="absolute inset-x-5 top-0 h-px bg-gold" aria-hidden="true" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cream">Peso neto</p>
              <p className="mt-4 text-[2.85rem] font-semibold leading-none tracking-tight tabular-nums">
                {net == null ? '—' : qty(net, 3)}
              </p>
              <div className="mt-5 flex items-end justify-between gap-3 border-t border-white/10 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">lb</p>
                <p className="text-right text-lg font-semibold tabular-nums text-cream">
                  {net == null ? '—' : qty(net / factor, 3)}
                  <span className="ml-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/70">qq</span>
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Peso bruto (lb)"><input className="field text-lg font-semibold tabular-nums" inputMode="decimal" value={form.gross_lb} onChange={(event) => set('gross_lb', event.target.value)} required /></Field>
              <Field label="Tara (lb)"><input className="field text-lg font-semibold tabular-nums" inputMode="decimal" value={form.tare_lb} onChange={(event) => set('tare_lb', event.target.value)} /></Field>
            </div>
            <Field label="Notas"><input className="field" value={form.notes} onChange={(event) => set('notes', event.target.value)} /></Field>
            <ErrorText>{error}</ErrorText>
            <button className="btn-primary h-12 w-full" disabled={busy} type="submit">{busy ? 'Guardando…' : 'Guardar ingreso'}</button>
          </div>
        </Section>
      </form>
      <ScaleReadout captureLabel="Usar como peso bruto" onCapture={(weight) => { set('gross_lb', String(weight)); set('scale_source', 'com'); notify('Peso bruto tomado de la báscula.'); }} />
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Ingresos registrados</h2>
          {intakes.data && <p className="text-xs font-medium tabular-nums text-muted">{intakes.data.length}</p>}
        </div>
        <Table
          columns={[
            { key: 'ticket', header: 'Ticket', render: (row) => <span className="font-medium tabular-nums">{row.ticket_number}</span> },
            { key: 'when', header: 'Fecha', render: (row) => when(row.received_at) },
            { key: 'own', header: 'Tipo', render: (row) => <Badge tone={ownershipTone(row.ownership)}>{row.ownership}</Badge> },
            { key: 'variety', header: 'Variedad', render: (row) => row.variety_name },
            { key: 'process', header: 'Proceso', render: (row) => row.process_name },
            { key: 'qq', header: 'Neto', render: (row) => <span className="font-medium tabular-nums">{qty(row.net_qq, 3)} qq</span> },
            { key: 'file', header: 'Formulario', render: (row) => (
              <span className="flex gap-3">
                <button type="button" className="text-xs font-medium text-cocoa underline decoration-gold/70 underline-offset-4" onClick={() => downloadFile(`/api/exports/intakes/${row.id}?format=pdf`, `${row.ticket_number}.pdf`)}>PDF</button>
                <button type="button" className="text-xs font-medium text-cocoa underline decoration-gold/70 underline-offset-4" onClick={() => downloadFile(`/api/exports/intakes/${row.id}?format=xlsx`, `${row.ticket_number}.xlsx`)}>Excel</button>
              </span>
            ) },
          ]}
          rows={intakes.data || []}
        />
      </div>
      {modal && (
        <Modal title={modal === 'variety' ? 'Nueva variedad' : modal === 'process' ? 'Nuevo proceso' : 'Nuevo empaque'} onClose={() => setModal(null)}>
          <form className="space-y-4" onSubmit={addCatalog}>
            <Field label="Nombre"><input className="field" value={newName} onChange={(event) => setNewName(event.target.value)} required /></Field>
            {modal === 'packaging' && <Field label="Capacidad en libras" hint="Opcional. Sirve para calcular el despacho."><input className="field tabular-nums" value={capacity} onChange={(event) => setCapacity(event.target.value)} /></Field>}
            <button className="btn-primary w-full" type="submit">Agregar</button>
          </form>
        </Modal>
      )}
    </Page>
  );
}
