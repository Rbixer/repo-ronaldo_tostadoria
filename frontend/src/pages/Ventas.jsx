import { useMemo, useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Section, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, qty, requiredNumber, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import { packageWeight } from './Empaque';

function moneyRound(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number + Math.sign(number) * Number.EPSILON) * 100) / 100;
}

function lineAmount(item) {
  const weight = toNumber(item.weight_lb);
  const price = item.price == null || item.price === '' ? null : Number(item.price);
  if (price == null || !Number.isFinite(weight) || !Number.isFinite(price)) return null;
  return moneyRound(weight * price);
}

function formatLb(value) {
  const weight = toNumber(value);
  return Number.isFinite(weight) ? `${qty(weight, 2)} lb` : `${value} lb`;
}

export function Ventas({ notify }) {
  const clients = useFetch('/api/clients');
  const inventory = useFetch('/api/inventory?available=1');
  const packaging = useFetch('/api/packaging');
  const orders = useFetch('/api/sales');
  const [term, setTerm] = useState('');
  const [clientId, setClientId] = useState('');
  const [notes, setNotes] = useState('');
  const [packagingNotes, setPackagingNotes] = useState('');
  const [line, setLine] = useState({ lot_id: '', packaging_type_id: '', packages: 1, weight_lb: '' });
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const filteredClients = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (clients.data || []).filter((client) => client.active && (!q || client.name.toLowerCase().includes(q) || (client.phone || '').includes(q)));
  }, [clients.data, term]);
  const packs = (packaging.data || []).filter((item) => item.active);
  const lots = inventory.data?.lots || [];
  const selectedClient = (clients.data || []).find((client) => String(client.id) === String(clientId)) || null;
  const draftWeight = items.reduce((sum, item) => {
    const weight = toNumber(item.weight_lb);
    return sum + (Number.isFinite(weight) ? weight : 0);
  }, 0);
  const draftTotal = items.reduce((sum, item) => {
    const amount = lineAmount(item);
    return amount == null ? sum : moneyRound(sum + amount);
  }, 0);
  const unpriced = items.some((item) => lineAmount(item) == null);

  function addLine(event) {
    event.preventDefault();
    const lot = lots.find((item) => String(item.id) === String(line.lot_id));
    const pack = packs.find((item) => String(item.id) === String(line.packaging_type_id));
    setItems([...items, { ...line, lot_code: lot?.lot_code, variety_name: lot?.variety_name, packaging_name: pack?.name, price: lot?.price_per_lb }]);
    setLine({ lot_id: '', packaging_type_id: '', packages: 1, weight_lb: '' });
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const order = await api.post('/api/sales', {
        client_id: clientId,
        notes,
        packaging_notes: packagingNotes,
        items: items.map((item) => {
          const packages = requiredNumber(item.packages, 'Los bultos');
          if (!Number.isInteger(packages) || packages <= 0) throw new Error('La cantidad de bultos debe ser un entero mayor a cero.');
          const weight = requiredNumber(item.weight_lb, 'El peso de la línea');
          if (weight <= 0) throw new Error('El peso de la línea debe ser mayor a cero.');
          return {
            lot_id: Number(item.lot_id),
            packaging_type_id: item.packaging_type_id ? Number(item.packaging_type_id) : null,
            packages,
            weight_lb: weight,
          };
        }),
      });
      setItems([]);
      setNotes('');
      setPackagingNotes('');
      orders.reload();
      inventory.reload();
      notify(`Orden ${order.order_number} generada por ${money(order.subtotal)}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page eyebrow="Comercial" title="Orden de venta" description="Elija el cliente, el café disponible y la forma de empaque. La orden descuenta el inventario.">
      <article className="card overflow-hidden">
        <header className="-mx-5 -mt-5 mb-5 border-b border-gold/30 bg-ink px-5 py-5 text-white">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">Creativa Coffee Roasters</p>
              <h2 className="mt-2 font-display text-4xl font-medium tracking-tight">Orden de venta</h2>
              <p className="mt-1 text-sm text-white/70">Borrador. El inventario se descuenta al generar.</p>
            </div>
            <div className="min-w-[9.5rem] rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Total</p>
              <p className="mt-1 font-display text-4xl font-medium tabular-nums tracking-tight">{money(draftTotal)}</p>
              {unpriced && <p className="mt-1 text-xs text-white/70">Falta precio en alguna línea.</p>}
            </div>
          </div>
          <div className="mt-5 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Cliente</p>
              {selectedClient ? (
                <>
                  <p className="mt-1 text-lg font-semibold">{selectedClient.name}</p>
                  <p className="text-sm text-white/70">{selectedClient.phone || 'Sin teléfono'} · {selectedClient.nit || 'Sin NIT'}</p>
                  {selectedClient.address && <p className="text-sm text-white/70">{selectedClient.address}</p>}
                </>
              ) : (
                <p className="mt-1 text-sm text-white/70">Ningún cliente elegido.</p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Líneas</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">{items.length}</p>
              <p className="text-sm text-white/70">{qty(draftWeight, 2)} lb</p>
            </div>
          </div>
        </header>

        <div className="space-y-5">
          <div>
            <Field label="Buscar cliente">
              <input className="field" placeholder="Nombre o teléfono" value={term} onChange={(event) => setTerm(event.target.value)} />
            </Field>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {filteredClients.slice(0, 6).map((client) => {
                const selected = String(clientId) === String(client.id);
                return (
                  <button type="button" key={client.id} className={`rounded-xl border px-4 py-3 text-left ${selected ? 'border-ink bg-ink text-white' : 'border-edge bg-canvas hover:bg-white'}`} onClick={() => setClientId(client.id)}>
                    <span className="block text-sm font-medium">{client.name}</span>
                    <span className={`block text-xs ${selected ? 'text-white/75' : 'text-muted'}`}>{client.phone || 'Sin teléfono'} · {client.nit || 'Sin NIT'}</span>
                  </button>
                );
              })}
            </div>
            {!clients.loading && !filteredClients.length && <p className="mt-3 rounded-xl border border-dashed border-edge bg-canvas px-4 py-3 text-sm text-muted">Ningún cliente activo coincide con la búsqueda.</p>}
            {filteredClients.length > 6 && <p className="mt-3 text-xs text-muted">Hay {filteredClients.length} coincidencias. La lista muestra las primeras 6.</p>}
          </div>

          <form className="grid gap-3 rounded-xl border border-edge bg-canvas p-4 md:grid-cols-4" onSubmit={addLine}>
            <div className="md:col-span-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Línea</p>
            </div>
            <Field label="Inventario">
              <select className="field" value={line.lot_id} onChange={(event) => setLine({ ...line, lot_id: event.target.value })} required>
                <option value="">Lote</option>
                {lots.map((lot) => <option key={lot.id} value={lot.id}>{lot.lot_code} · {qty(lot.available_lb, 2)} lb · {lot.price_per_lb ? money(lot.price_per_lb) : 'sin precio'}</option>)}
              </select>
            </Field>
            <Field label="Empaque">
              <select className="field" value={line.packaging_type_id} onChange={(event) => {
                const packagingType = packs.find((item) => String(item.id) === event.target.value);
                setLine({ ...line, packaging_type_id: event.target.value, weight_lb: packageWeight(packagingType, line.packages) || line.weight_lb });
              }}>
                <option value="">Definir</option>
                {packs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <Field label="Bultos">
              <input className="field" value={line.packages} onChange={(event) => {
                const packagingType = packs.find((item) => String(item.id) === String(line.packaging_type_id));
                setLine({ ...line, packages: event.target.value, weight_lb: packageWeight(packagingType, event.target.value) || line.weight_lb });
              }} />
            </Field>
            <Field label="Peso total (lb)"><input className="field" value={line.weight_lb} onChange={(event) => setLine({ ...line, weight_lb: event.target.value })} required /></Field>
            <div className="md:col-span-4"><button className="btn-ghost" type="submit">Agregar línea</button></div>
          </form>

          {items.length ? (
            <div className="space-y-3">
              <Table
                columns={[
                  { key: 'lot', header: 'Café', render: (row) => (
                    <span className="block">
                      <span className="block font-medium">{row.lot_code}</span>
                      <span className="block text-xs text-muted">{row.variety_name || '—'}</span>
                    </span>
                  ) },
                  { key: 'pack', header: 'Empaque', render: (row) => row.packaging_name || 'Empaque por definir' },
                  { key: 'packages', header: 'Bultos', render: (row) => <span className="tabular-nums">{row.packages}</span> },
                  { key: 'weight', header: 'Peso', render: (row) => <span className="tabular-nums">{formatLb(row.weight_lb)}</span> },
                  { key: 'price', header: 'Precio / lb', render: (row) => <span className="tabular-nums">{row.price == null || row.price === '' ? 'Sin precio' : money(row.price)}</span> },
                  { key: 'amount', header: 'Importe', render: (row) => {
                    const amount = lineAmount(row);
                    return <span className="font-medium tabular-nums">{amount == null ? '—' : money(amount)}</span>;
                  } },
                ]}
                rows={items}
              />
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-canvas px-5 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Peso de la orden</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{qty(draftWeight, 2)} lb</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">Total</p>
                  <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-ink">{money(draftTotal)}</p>
                  {unpriced && <p className="mt-1 text-xs text-muted">El total no incluye líneas sin precio.</p>}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-edge bg-canvas px-4 py-8 text-center">
              <p className="text-sm font-medium text-ink">Sin líneas</p>
              <p className="mt-1 text-sm text-muted">Agregue lote, empaque, bultos y peso.</p>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Cómo se empaca y entrega"><textarea className="field min-h-20" value={packagingNotes} onChange={(event) => setPackagingNotes(event.target.value)} placeholder="Ejemplo: 8 bolsas de 5 lb, etiqueta con lote y fecha de tueste." /></Field>
            <Field label="Notas de la orden"><input className="field" value={notes} onChange={(event) => setNotes(event.target.value)} /></Field>
          </div>
          <ErrorText>{error}</ErrorText>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4">
            <p className="text-sm text-muted">{!clientId ? 'Falta elegir el cliente.' : !items.length ? 'Falta al menos una línea.' : 'Lista para generar. El inventario se descuenta.'}</p>
            <button className="btn-primary" type="button" disabled={!items.length || !clientId || saving} onClick={save}>{saving ? 'Generando…' : 'Generar orden de venta'}</button>
          </div>
        </div>
      </article>
      <Section title="Órdenes registradas" hint="PDF y Excel de cada orden.">
        <Table
          columns={[
            { key: 'number', header: 'Orden', render: (row) => <span className="font-medium">{row.order_number}</span> },
            { key: 'client', header: 'Cliente', render: (row) => row.client_name },
            { key: 'status', header: 'Estado', render: (row) => <span className="inline-flex rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-ink">{row.status}</span> },
            { key: 'total', header: 'Total', render: (row) => <span className="font-medium tabular-nums">{money(row.subtotal)}</span> },
            { key: 'files', header: 'Documentos', render: (row) => (
              <DownloadButtons
                onPdf={() => downloadFile(`/api/exports/sales/${row.id}?format=pdf`, `${row.order_number}.pdf`)}
                onExcel={() => downloadFile(`/api/exports/sales/${row.id}?format=xlsx`, `${row.order_number}.xlsx`)}
              />
            ) },
          ]}
          rows={orders.data || []}
        />
      </Section>
    </Page>
  );
}
