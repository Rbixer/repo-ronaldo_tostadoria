import { useEffect, useState } from 'react';
import { ErrorText, Field, Page } from '../components/ui';
import { api } from '../lib/api';
import { useFetch } from '../lib/useFetch';

export function Ajustes({ notify }) {
  const settings = useFetch('/api/settings');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (settings.data) {
      setForm({
        ...settings.data,
        igss_laboral_rate: Number(settings.data.igss_laboral_rate),
        igss_patronal_rate: Number(settings.data.igss_patronal_rate),
        igss_salary_cap: settings.data.igss_salary_cap ?? '',
      });
    }
  }, [settings.data]);

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.patch('/api/settings', form);
      settings.reload();
      notify('Parámetros actualizados.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (!form) return <p className="text-muted">Cargando parámetros…</p>;
  return (
    <Page eyebrow="Reglas" title="Ajustes" description="Quintal, plazo de entrega e IGSS se cambian aquí, sin tocar el código.">
      <form className="card grid gap-4 md:grid-cols-2" onSubmit={save}>
        <Field label="IGSS laboral (0.0483 = 4.83%)" hint="Se aplica al total devengado: sueldo fijo + horas extras.">
          <input className="field" value={form.igss_laboral_rate} onChange={(event) => setForm({ ...form, igss_laboral_rate: event.target.value })} />
        </Field>
        <Field label="IGSS patronal (0.1267 = 12.67%)" hint="Se muestra como costo de la tostaduría. No se resta del líquido.">
          <input className="field" value={form.igss_patronal_rate} onChange={(event) => setForm({ ...form, igss_patronal_rate: event.target.value })} />
        </Field>
        <Field label="Techo salarial del IGSS" hint="Vacío: no hay techo y la tasa corre sobre todo el devengado.">
          <input className="field" value={form.igss_salary_cap} onChange={(event) => setForm({ ...form, igss_salary_cap: event.target.value })} />
        </Field>
        <Field label="Horas del mes"><input className="field" value={form.hours_per_month} onChange={(event) => setForm({ ...form, hours_per_month: event.target.value })} /></Field>
        <Field label="Multiplicador de hora extra"><input className="field" value={form.overtime_multiplier} onChange={(event) => setForm({ ...form, overtime_multiplier: event.target.value })} /></Field>
        <Field label="Libras por quintal"><input className="field" value={form.qq_to_lb} onChange={(event) => setForm({ ...form, qq_to_lb: event.target.value })} /></Field>
        <Field label="Horas máximas de entrega"><input className="field" value={form.delivery_hours} onChange={(event) => setForm({ ...form, delivery_hours: event.target.value })} /></Field>
        <Field label="Unidad preferida de báscula">
          <select className="field" value={form.scale_unit} onChange={(event) => setForm({ ...form, scale_unit: event.target.value })}>
            <option value="lb">Libras</option>
            <option value="kg">Kilogramos</option>
          </select>
        </Field>
        <div className="md:col-span-2 space-y-3">
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary" type="submit">Guardar parámetros</button>
        </div>
      </form>
      <article className="card space-y-3 text-sm leading-6 text-muted">
        <h2 className="text-sm font-semibold text-ink">Cómo se lee la báscula</h2>
        <p>Simulador: el servidor inventa un peso estable para practicar y para las pruebas, sin hardware.</p>
        <p>Web Serial: Chrome o Edge piden el puerto al usuario. La lectura ocurre en el navegador y no depende de instalar controladores en el servidor. El código está aislado en <span className="text-coffee">frontend/src/scale</span>.</p>
        <p>Agente COM: el backend abre el puerto físico con el paquete opcional serialport. Sirve cuando la pesa está conectada a la misma máquina que ejecuta la API. También puede correrse aparte con <span className="text-coffee">node backend/src/scale/standalone.js COM3 9600 lb</span>.</p>
      </article>
    </Page>
  );
}
