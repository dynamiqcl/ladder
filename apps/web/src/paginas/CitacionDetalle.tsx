import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CitacionDetalle as Detalle, ESTADOS_ASISTENCIA, ETIQUETAS, EstadoAsistencia, FilaAsistencia } from '@ladder/shared';
import { Aviso, BarraAsistencia, Boton, Cargando, COLOR_ASISTENCIA, cx, EnlaceBoton, Entrada, Insignia } from '../componentes/ui';
import { api } from '../lib/api';
import { fechaLarga, hora, nombreCompleto, relativo } from '../lib/formato';
import { useSesion } from '../lib/sesion';

// Botón seleccionado: color pleno del estado. Letra corta en el celular, palabra completa en pantallas anchas.
const SELECCION: Record<EstadoAsistencia, string> = {
  presente: 'bg-presente text-white border-presente',
  atrasado: 'bg-atrasado text-white border-atrasado',
  justificado: 'bg-justificado text-white border-justificado',
  ausente: 'bg-ausente text-white border-ausente',
};
const LETRA: Record<EstadoAsistencia, string> = { presente: 'P', atrasado: 'A', justificado: 'J', ausente: 'F' };

export function CitacionDetalle() {
  const { id = '' } = useParams();
  const { puedeGestionar } = useSesion();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['citacion', id], queryFn: () => api<Detalle>(`/citaciones/${id}`) });

  // Cambios aún no guardados: personaId → estado.
  const [cambios, setCambios] = useState<Record<string, EstadoAsistencia>>({});
  const [filtro, setFiltro] = useState('');
  const [confirmarCierre, setConfirmarCierre] = useState(false);

  const alGuardar = (d: Detalle) => {
    qc.setQueryData(['citacion', id], d);
    qc.invalidateQueries({ queryKey: ['citaciones'] });
    qc.invalidateQueries({ queryKey: ['panel'] });
    setCambios({});
    setConfirmarCierre(false);
  };

  const guardar = useMutation({
    mutationFn: (cerrar: boolean) =>
      api<Detalle>(`/citaciones/${id}/asistencia`, {
        metodo: 'PUT',
        cuerpo: { registros: Object.entries(cambios).map(([personaId, estado]) => ({ personaId, estado })), cerrar },
      }),
    onSuccess: alGuardar,
  });

  const cancelar = useMutation({
    mutationFn: () => api<Detalle>(`/citaciones/${id}/cancelar`, { metodo: 'POST' }),
    onSuccess: alGuardar,
  });

  const lista = q.data?.lista ?? [];
  const visibles = useMemo(() => {
    const t = filtro.trim().toLowerCase();
    if (!t) return lista;
    return lista.filter((f) => `${f.nombres} ${f.apellidos} ${f.cargo ?? ''}`.toLowerCase().includes(t));
  }, [lista, filtro]);

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  const c = q.data;

  const estadoDe = (f: FilaAsistencia) => cambios[f.personaId] ?? f.estado;
  const conteo = Object.fromEntries(ESTADOS_ASISTENCIA.map((e) => [e, 0])) as Record<EstadoAsistencia, number>;
  let sinMarcar = 0;
  if (puedeGestionar) {
    for (const f of lista) {
      const e = estadoDe(f);
      if (e) conteo[e]++;
      else sinMarcar++;
    }
  }
  const totales = puedeGestionar ? { ...conteo, sinRegistro: sinMarcar } : c.conteo;
  const pendientes = Object.keys(cambios).length;
  const editable = puedeGestionar && c.estado !== 'cancelada';

  const marcarRestantes = (estado: EstadoAsistencia) =>
    setCambios((x) => {
      const n = { ...x };
      for (const f of lista) if (!estadoDe(f)) n[f.personaId] = estado;
      return n;
    });

  return (
    <div className={cx(editable && 'pb-24')}>
      <header className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Insignia>{ETIQUETAS.tipoCitacion[c.tipo]}</Insignia>
          {c.estado !== 'programada' && <Insignia tono={c.estado === 'cancelada' ? 'alerta' : 'neutro'}>{ETIQUETAS.estadoCitacion[c.estado]}</Insignia>}
          {!c.obligatoria && <Insignia>Asistencia voluntaria</Insignia>}
        </div>
        <h1 className={cx('font-cond text-4xl leading-none font-bold tracking-tight sm:text-5xl', c.estado === 'cancelada' && 'text-tinta-tenue line-through')}>
          {c.titulo}
        </h1>
        <p className="mt-3 text-lg">
          {fechaLarga(c.inicio)}
          {c.fin && ` a ${hora(c.fin)}`}
          {c.estado === 'programada' && <span className="text-tinta-suave"> · {relativo(c.inicio)}</span>}
        </p>
        {c.lugar && <p className="text-tinta-suave">{c.lugar}</p>}
        {c.descripcion && <p className="mt-3 max-w-2xl text-tinta-suave">{c.descripcion}</p>}
        {c.creadaPor && <p className="mt-3 text-sm text-tinta-tenue">Citó: {c.creadaPor}</p>}
      </header>

      {(guardar.error || cancelar.error) && (
        <div className="mb-4">
          <Aviso>{(guardar.error ?? cancelar.error)?.message}</Aviso>
        </div>
      )}

      {/* Tablero de la lista: totales en vivo mientras se marca */}
      <section className="sticky top-14 z-10 -mx-4 border-y border-linea bg-papel/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border md:top-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {ESTADOS_ASISTENCIA.map((e) => (
            <span key={e} className="inline-flex items-center gap-1.5 text-sm">
              <span className={cx('size-2.5 rounded-sm', COLOR_ASISTENCIA[e])} aria-hidden="true" />
              <span className="font-cond text-xl font-bold tabular-nums">{totales[e]}</span>
              <span className="text-tinta-suave">{ETIQUETAS.estadoAsistencia[e].toLowerCase()}</span>
            </span>
          ))}
          {totales.sinRegistro > 0 && (
            <span className="text-sm text-tinta-tenue">
              <span className="font-cond text-xl font-bold text-tinta-suave tabular-nums">{totales.sinRegistro}</span> sin marcar
            </span>
          )}
        </div>
        <div className="mt-2">
          <BarraAsistencia conteo={totales} />
        </div>
      </section>

      {puedeGestionar ? (
        <section className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <Entrada
              type="search"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Buscar por nombre o cargo"
              className="max-w-xs"
              aria-label="Buscar voluntario"
            />
            {editable && sinMarcar > 0 && (
              <Boton variante="secundario" onClick={() => marcarRestantes('presente')}>
                Marcar {sinMarcar} restantes como presentes
              </Boton>
            )}
          </div>

          <ul className="divide-y divide-linea overflow-hidden rounded-lg border border-linea bg-blanco">
            {visibles.map((f) => {
              const actual = estadoDe(f);
              const cambiado = f.personaId in cambios;
              return (
                <li key={f.personaId} className={cx('flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-5', cambiado && 'bg-bronce-claro/50')}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {f.apellidos}, {f.nombres}
                    </p>
                    <p className="text-sm text-tinta-tenue">
                      {f.cargo ? <span className="font-semibold text-bronce">{f.cargo}</span> : 'Voluntario'}
                      {f.observacion && ` · ${f.observacion}`}
                    </p>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 sm:flex" role="radiogroup" aria-label={`Asistencia de ${nombreCompleto(f)}`}>
                    {ESTADOS_ASISTENCIA.map((e) => (
                      <button
                        key={e}
                        role="radio"
                        aria-checked={actual === e}
                        disabled={!editable}
                        onClick={() => setCambios((x) => ({ ...x, [f.personaId]: e }))}
                        className={cx(
                          'min-h-11 rounded-md border px-2 text-sm font-semibold transition-colors sm:min-w-24',
                          actual === e ? SELECCION[e] : 'border-linea bg-blanco text-tinta-suave hover:border-tinta-suave',
                          !editable && 'cursor-default',
                        )}
                      >
                        <span className="sm:hidden" aria-hidden="true">{LETRA[e]}</span>
                        <span className="sr-only sm:not-sr-only">{ETIQUETAS.estadoAsistencia[e]}</span>
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
            {visibles.length === 0 && <li className="px-5 py-8 text-center text-tinta-tenue">Nadie coincide con “{filtro}”.</li>}
          </ul>
          <p className="mt-2 text-sm text-tinta-tenue sm:hidden">P presente · A atrasado · J justificado · F ausente (falta)</p>
        </section>
      ) : (
        <MiAsistencia fila={lista[0]} estadoCitacion={c.estado} />
      )}

      {editable && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-linea bg-blanco px-4 py-3 md:bottom-0 md:left-[17rem]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-end gap-3 sm:px-4">
            {confirmarCierre ? (
              <>
                <p className="mr-auto text-sm">
                  {sinMarcar > 0 ? (
                    <>
                      <strong>{sinMarcar}</strong> sin marcar quedarán como <strong>ausentes</strong>. ¿Cerrar la lista?
                    </>
                  ) : (
                    'Se guardan los cambios y la lista queda cerrada.'
                  )}
                </p>
                <Boton variante="secundario" onClick={() => setConfirmarCierre(false)}>
                  Seguir marcando
                </Boton>
                <Boton onClick={() => guardar.mutate(true)} disabled={guardar.isPending}>
                  {guardar.isPending ? 'Cerrando…' : 'Cerrar lista'}
                </Boton>
              </>
            ) : (
              <>
                <p className="mr-auto text-sm text-tinta-suave">
                  {pendientes ? `${pendientes} cambio${pendientes > 1 ? 's' : ''} sin guardar` : c.estado === 'cerrada' ? 'Lista cerrada: puedes corregir y guardar' : 'Marca la asistencia de cada voluntario'}
                </p>
                {c.estado === 'programada' && pendientes === 0 && (
                  <Boton variante="fantasma" onClick={() => cancelar.mutate()} disabled={cancelar.isPending}>
                    Cancelar citación
                  </Boton>
                )}
                <Boton variante="secundario" onClick={() => guardar.mutate(false)} disabled={!pendientes || guardar.isPending}>
                  Guardar
                </Boton>
                {c.estado === 'programada' && <Boton onClick={() => setConfirmarCierre(true)}>Cerrar lista</Boton>}
              </>
            )}
          </div>
        </div>
      )}

      {!editable && puedeGestionar && (
        <div className="mt-6">
          <EnlaceBoton to="/citaciones" variante="secundario">
            Volver a citaciones
          </EnlaceBoton>
        </div>
      )}
    </div>
  );
}

function MiAsistencia({ fila, estadoCitacion }: { fila?: FilaAsistencia; estadoCitacion: string }) {
  const e = fila?.estado;
  return (
    <section className="mt-6 rounded-lg border border-linea bg-blanco p-5">
      <h2 className="font-cond text-2xl font-bold">Tu asistencia</h2>
      {e ? (
        <p className="mt-2 flex items-center gap-2 text-lg">
          <span className={cx('size-3 rounded-sm', COLOR_ASISTENCIA[e])} aria-hidden="true" />
          {ETIQUETAS.estadoAsistencia[e]}
          {fila?.observacion && <span className="text-tinta-suave">· {fila.observacion}</span>}
        </p>
      ) : (
        <p className="mt-2 text-tinta-suave">
          {estadoCitacion === 'programada' ? 'Aún no se pasa lista. Si no puedes asistir, avisa a tu oficial para justificar.' : 'Sin registro.'}
        </p>
      )}
    </section>
  );
}
