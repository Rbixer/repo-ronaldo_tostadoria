import { useMemo, useState } from 'react';
import { DownloadButtons, ErrorText, Field, Page, Table } from '../components/ui';
import { api, downloadFile } from '../lib/api';
import { money, qty, toNumber } from '../lib/format';
import { useFetch } from '../lib/useFetch';
import { packageWeight } from './Empaque';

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
  const filteredClients = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (clients.data || []).filter((client) => client.active && (!q || client.name.toLowerCase().includes(q) || (client.phone || '').includes(q)));
  }, [clients.data, term]);
  const packs = (packaging.data || []).filter((item) => item.active);
  const lots = inventory.data?.lots || [];

  function addLine(event) {
    event.preventDefault();
    const lot = lots.find((item) => String(item.id) === String(line.lot_id));
    const pack = packs.find((item) => String(item.id) === String(line.packaging_type_id));
    setItems([...items, { ...line, lot_code: lot?.lot_code, variety_name: lot?.variety_name, packaging_name: pack?.name, price: lot?.price_per_lb }]);
    setLine({ lot_id: '', packaging_type_id: '', packages: 1, weight_lb: '' });
  }

  async function save() {
    setError('');
    try {
      const order = await api.post('/api/sales', {
        client_id: clientId,
        notes,
        packaging_notes: packagingNotes,
        items: items.map((item) => ({
          lot_id: Number(item.lot_id),
          packaging_type_id: item.packaging_type_id ? Number(item.packaging_type_id) : null,
          packages: Number(item.packages),
          weight_lb: toNumber(item.weight_lb),
        })),
      });
      setItems([]);
      setNotes('');
      setPackagingNotes('');
      orders.reload();
      inventory.reload();
      notify(`Orden ${order.order_number} generada por ${money(order.subtotal)}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Page eyebrow="Comercial" title="Orden de venta" description="Elija el cliente, el café disponible y la forma de empaque. La orden descuenta el inventario.">
      <div className="card space-y-4">
        <Field label="Buscar cliente">
          <input className="field" placeholder="Nombre o teléfono" value={term} onChange={(event) => setTerm(event.target.value)} />
        </Field>
        <div className="grid gap-2 md:grid-cols-2">
          {filteredClients.slice(0, 6).map((client) => (
            <button type="button" key={client.id} className={`rounded-xl border px-4 py-3 text-left ${String(clientId) === String(client.id) ? 'border-pine bg-pine text-white' : 'border-edge bg-white hover:bg-canvas'}`} onClick={() => setClientId(client.id)}>
              <span className="block text-sm">{client.name}</span>
              <span className="block text-xs opacity-80">{client.phone || 'Sin teléfono'} · {client.nit || 'Sin NIT'}</span>
            </button>
          ))}
        </div>
        <form className="grid gap-3 md:grid-cols-4" onSubmit={addLine}>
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
        <Field label="Cómo se empaca y entrega"><textarea className="field min-h-20" value={packagingNotes} onChange={(event) => setPackagingNotes(event.target.value)} placeholder="Ejemplo: 8 bolsas de 5 lb, etiqueta con lote y fecha de tueste." /></Field>
        <Field label="Notas de la orden"><input className="field" value={notes} onChange={(event) => setNotes(event.target.value)} /></Field>
        {!!items.length && (
          <ul className="space-y-2 text-sm">
            {items.map((item, index) => <li key={`${item.lot_id}-${index}`} className="rounded-xl border border-edge px-3 py-2">{item.lot_code} · {item.packaging_name || 'Empaque por definir'} · {item.packages} bultos · {item.weight_lb} lb</li>)}
          </ul>
        )}
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary" type="button" disabled={!items.length || !clientId} onClick={save}>Generar orden de venta</button>
      </div>
      <Table
        columns={[
          { key: 'number', header: 'Orden', render: (row) => row.order_number },
          { key: 'client', header: 'Cliente', render: (row) => row.client_name },
          { key: 'status', header: 'Estado', render: (row) => row.status },
          { key: 'total', header: 'Total', render: (row) => money(row.subtotal) },
          { key: 'files', header: 'Documentos', render: (row) => (
            <DownloadButtons
              onPdf={() => downloadFile(`/api/exports/sales/${row.id}?format=pdf`, `${row.order_number}.pdf`)}
              onExcel={() => downloadFile(`/api/exports/sales/${row.id}?format=xlsx`, `${row.order_number}.xlsx`)}
            />
          ) },
        ]}
        rows={orders.data || []}
      />
    </Page>
  );
}
