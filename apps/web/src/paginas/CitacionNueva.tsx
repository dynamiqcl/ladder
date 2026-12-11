import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CitacionDetalle, crearCitacionSchema, ETIQUETAS, TIPOS_CITACION, TipoCitacion } from '@ladder/shared';
import { AreaTexto, Aviso, Boton, Campo, Encabezado, Entrada, EnlaceBoton, Selector } from '../componentes/ui';
import { api, ErrorApi } from '../lib/api';
import { aInputFecha } from '../lib/formato';

function proximoSabado20h(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(20, 0, 0, 0);
  return aInputFecha(d);
}

export function CitacionNueva() {
  const navegar = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({
    tipo: 'academia' as TipoCitacion,
    titulo: '',
    inicio: proximoSabado20h(),
    fin: '',
    lugar: 'Cuartel',
    descripcion: '',
    obligatoria: true,
    notificar: true,
  });
  const [errores, setErrores] = useState<Record<string, string>>({});

  const crear = useMutation({
    mutationFn: (cuerpo: unknown) => api<CitacionDetalle>('/citaciones', { metodo: 'POST', cuerpo }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['citaciones'] });
      qc.invalidateQueries({ queryKey: ['panel'] });
      navegar(`/citaciones/${c.id}`, { replace: true });
    },
  });

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  function enviar(e: FormEvent) {
    e.preventDefault();
    const cuerpo = {
      ...f,
      inicio: f.inicio ? new Date(f.inicio).toISOString() : '',
      fin: f.fin ? new Date(f.fin).toISOString() : undefined,
      lugar: f.lugar || undefined,
      descripcion: f.descripcion || undefined,
    };
    // Mismo esquema que valida la API (@ladder/shared).
    const r = crearCitacionSchema.safeParse(cuerpo);
    if (!r.success) {
      setErrores(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrores({});
    crear.mutate(r.data);
  }

  const errorApi = crear.error instanceof ErrorApi ? crear.error.message : crear.error ? 'No se pudo crear la citación' : null;

  return (
    <>
      <Encabezado titulo="Nueva citación" bajada="La dotación activa recibe el aviso por correo si lo dejas marcado." />
      <form onSubmit={enviar} className="max-w-2xl space-y-5" noValidate>
        {errorApi && <Aviso>{errorApi}</Aviso>}

        <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
          <Campo etiqueta="Tipo">
            <Selector value={f.tipo} onChange={(e) => set('tipo', e.target.value as TipoCitacion)}>
              {TIPOS_CITACION.map((t) => (
                <option key={t} value={t}>
                  {ETIQUETAS.tipoCitacion[t]}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Título" error={errores.titulo}>
            <Entrada
              value={f.titulo}
              onChange={(e) => set('titulo', e.target.value)}
              placeholder="Academia de rescate vehicular"
              aria-invalid={!!errores.titulo}
              autoFocus
            />
          </Campo>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Campo etiqueta="Inicio" error={errores.inicio}>
            <Entrada type="datetime-local" value={f.inicio} onChange={(e) => set('inicio', e.target.value)} aria-invalid={!!errores.inicio} />
          </Campo>
          <Campo etiqueta="Término (opcional)" error={errores.fin}>
            <Entrada type="datetime-local" value={f.fin} onChange={(e) => set('fin', e.target.value)} aria-invalid={!!errores.fin} />
          </Campo>
        </div>

        <Campo etiqueta="Lugar">
          <Entrada value={f.lugar} onChange={(e) => set('lugar', e.target.value)} />
        </Campo>

        <Campo etiqueta="Instrucciones (opcional)" ayuda="Tenida, materiales, hora de presentación…">
          <AreaTexto value={f.descripcion} onChange={(e) => set('descripcion', e.target.value)} />
        </Campo>

        <fieldset className="space-y-3">
          <legend className="sr-only">Opciones</legend>
          <Casilla
            marcada={f.obligatoria}
            onCambio={(v) => set('obligatoria', v)}
            texto="Asistencia obligatoria"
            ayuda="Cuenta para el porcentaje de asistencia de cada voluntario."
          />
          <Casilla
            marcada={f.notificar}
            onCambio={(v) => set('notificar', v)}
            texto="Avisar por correo a la dotación activa"
          />
        </fieldset>

        <div className="flex gap-3 pt-2">
          <Boton type="submit" disabled={crear.isPending}>
            {crear.isPending ? 'Creando…' : 'Crear citación'}
          </Boton>
          <EnlaceBoton to="/citaciones" variante="secundario">
            Volver
          </EnlaceBoton>
        </div>
      </form>
    </>
  );
}

export function Casilla({ marcada, onCambio, texto, ayuda }: { marcada: boolean; onCambio: (v: boolean) => void; texto: string; ayuda?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={marcada} onChange={(e) => onCambio(e.target.checked)} className="mt-1 size-5 accent-tinta" />
      <span>
        <span className="font-semibold">{texto}</span>
        {ayuda && <span className="block text-sm text-tinta-tenue">{ayuda}</span>}
      </span>
    </label>
  );
}
