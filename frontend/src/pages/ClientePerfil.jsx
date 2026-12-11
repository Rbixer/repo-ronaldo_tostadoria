import { useParams } from 'react-router-dom';
import { Fact, initials, Kpi, ProfilePanel, ProfileView, StatusPill } from '../components/Profile';
import { money, qty, when } from '../lib/format';
import { useFetch } from '../lib/useFetch';

const FORMULA = { pendiente: 'Pendiente', en_proceso: 'En proceso', listo: 'Listo', entregado: 'Entregado' };
const ORDER = { confirmada: 'Confirmada', entregada: 'Entregada', anulada: 'Anulada' };

export function ClientePerfil() {
  const { id } = useParams();
  const profile = useFetch(`/api/clients/${id}/profile`);
  if (profile.loading) return <p className="text-sm text-muted">Abriendo el perfil…</p>;
  if (profile.error) return <p className="text-sm text-red-800">{profile.error}</p>;

  const { client, intakes, formulas, orders, totals } = profile.data;

  return (
    <ProfileView
      backTo="/clientes"
      backLabel="Volver a clientes"
      kicker="Cuenta comercial"
      title={client.name}
      meta={[client.nit && `NIT ${client.nit}`, client.phone, client.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
      mark={initials(client.name)}
      badge={<StatusPill active={client.active} />}
      kpis={[
        <Kpi key="sales" label="Ventas" value={money(totals.sales)} detail={totals.orders === 1 ? '1 orden vigente' : `${totals.orders} órdenes vigentes`} />,
        <Kpi key="qq" label="Café ingresado" value={`${qty(totals.net_qq, 3)} qq`} detail={`${totals.intakes} ingresos activos`} />,
        <Kpi key="formulas" label="Fórmulas abiertas" value={totals.open_formulas} detail="Plazo de 48 horas" />,
        <Kpi key="orders" label="Órdenes" value={orders.length} detail="Incluye anuladas" />,
      ]}
      main={(
        <>
          <ProfilePanel title="Ficha comercial">
            <div className="grid gap-3 sm:grid-cols-2">
              <Fact label="Teléfono" value={client.phone} />
              <Fact label="Correo" value={client.email} />
              <Fact label="NIT" value={client.nit} />
              <Fact label="Dirección" value={client.address} />
              {client.notes && <div className="sm:col-span-2"><Fact label="Notas" value={client.notes} /></div>}
            </div>
          </ProfilePanel>
          <ProfilePanel title="Café que ha entregado">
            {intakes.length ? (
              <ul className="divide-y divide-[#efe4d2]">
                {intakes.map((intake) => (
                  <li key={intake.id} className="flex flex-wrap items-baseline justify-between gap-3 py-4">
                    <div>
                      <p className="font-medium text-ink">{intake.variety_name}</p>
                      <p className="mt-1 text-sm text-muted">{intake.ticket_number} · {intake.process_name} · {when(intake.received_at)}</p>
                    </div>
                    <p className="text-2xl text-pine tabular-nums">{qty(intake.net_qq, 3)} qq</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xl italic text-[#5e554c]">Todavía no tiene ingresos a su nombre.</p>}
          </ProfilePanel>
          <ProfilePanel title="Órdenes de venta">
            {orders.length ? (
              <ul className="divide-y divide-[#efe4d2]">
                {orders.map((order) => (
                  <li key={order.id} className="flex flex-wrap items-baseline justify-between gap-3 py-4">
                    <div>
                      <p className="font-medium text-ink">{order.order_number}</p>
                      <p className="mt-1 text-sm text-muted">{ORDER[order.status] || order.status} · {qty(order.weight_lb, 2)} lb · {when(order.created_at)}</p>
                    </div>
                    <p className="text-2xl tabular-nums text-ink">{money(order.subtotal)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="text-xl italic text-[#5e554c]">Todavía no tiene órdenes.</p>}
          </ProfilePanel>
        </>
      )}
      side={(
        <ProfilePanel title="Fórmulas">
          {formulas.length ? (
            <ul className="space-y-4">
              {formulas.map((formula) => (
                <li key={formula.id} className="border-b border-[#efe4d2] pb-3">
                  <p className="font-medium text-ink">{formula.name}</p>
                  <p className="mt-1 text-sm text-muted">{formula.code} · {FORMULA[formula.status] || formula.status}</p>
                  <p className="mt-1 text-sm tabular-nums text-pine">{Number(formula.hours_remaining) < 0 ? `${qty(Math.abs(formula.hours_remaining), 1)} h de retraso` : `${qty(formula.hours_remaining, 1)} h`}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm leading-6 text-muted">Las fórmulas de tueste de este cliente aparecen aquí, con su plazo.</p>}
        </ProfilePanel>
      )}
    />
  );
}
