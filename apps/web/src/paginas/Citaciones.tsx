import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ASISTENCIA_EFECTIVA, CitacionResumen, ETIQUETAS } from '@ladder/shared';
import { Aviso, BarraAsistencia, BloqueFecha, Cargando, cx, EnlaceBoton, Encabezado, Insignia, Vacio } from '../componentes/ui';
import { api } from '../lib/api';
import { diaSemana, hora, relativo } from '../lib/formato';
import { useSesion } from '../lib/sesion';

type Periodo = 'pendientes' | 'historial';

export function Citaciones() {
  const { puedeGestionar } = useSesion();
  const [params, setParams] = useSearchParams();
  const periodo: Periodo = params.get('periodo') === 'historial' ? 'historial' : 'pendientes';
  const q = useQuery({
    queryKey: ['citaciones', periodo],
    queryFn: () => api<CitacionResumen[]>(`/citaciones?periodo=${periodo}`),
  });

  return (
    <>
      <Encabezado
        titulo="Citaciones"
        bajada="Academias, ejercicios, reuniones y guardias de la compañía."
        acciones={puedeGestionar && <EnlaceBoton to="/citaciones/nueva">Nueva citación</EnlaceBoton>}
      />

      <div className="mb-5 inline-flex rounded-md border border-linea bg-blanco p-1" role="tablist">
        {(['pendientes', 'historial'] as const).map((p) => (
          <button
            key={p}
            role="tab"
            aria-selected={periodo === p}
            onClick={() => setParams(p === 'pendientes' ? {} : { periodo: p })}
            className={cx(
              'rounded px-4 py-1.5 text-sm font-semibold',
              periodo === p ? 'bg-tinta text-papel' : 'text-tinta-suave hover:text-tinta',
            )}
          >
            {p === 'pendientes' ? 'Por pasar lista' : 'Historial'}
          </button>
        ))}
      </div>

      {q.isPending ? (
        <Cargando />
      ) : q.isError ? (
        <Aviso>{q.error.message}</Aviso>
      ) : q.data.length === 0 ? (
        <Vacio titulo={periodo === 'pendientes' ? 'No hay citaciones pendientes' : 'Todavía no hay historial'}>
          {periodo === 'pendientes' && puedeGestionar ? 'Crea una citación para empezar.' : null}
        </Vacio>
      ) : (
        <ol className="divide-y divide-linea overflow-hidden rounded-lg border border-linea bg-blanco">
          {q.data.map((c) => (
            <Fila key={c.id} c={c} />
          ))}
        </ol>
      )}
    </>
  );
}

function Fila({ c }: { c: CitacionResumen }) {
  const registrados = c.conteo.presente + c.conteo.atrasado + c.conteo.justificado + c.conteo.ausente;
  const efectivos = ASISTENCIA_EFECTIVA.reduce((s, e) => s + c.conteo[e], 0);
  const pct = registrados ? Math.round((100 * efectivos) / registrados) : null;
  const cancelada = c.estado === 'cancelada';

  return (
    <li>
      <Link to={`/citaciones/${c.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-papel sm:px-5">
        <BloqueFecha iso={c.inicio} apagado={c.estado !== 'programada'} />
        <div className="min-w-0 flex-1">
          <p className={cx('truncate font-semibold', cancelada && 'text-tinta-tenue line-through')}>{c.titulo}</p>
          <p className="text-sm text-tinta-suave">
            {ETIQUETAS.tipoCitacion[c.tipo]} · <span className="capitalize">{diaSemana(c.inicio)}</span> {hora(c.inicio)}
            {c.lugar ? ` · ${c.lugar}` : ''}
          </p>
          {c.estado === 'cerrada' && (
            <div className="mt-2 max-w-xs">
              <BarraAsistencia conteo={c.conteo} />
            </div>
          )}
        </div>
        <div className="shrink-0 text-right text-sm">
          {c.estado === 'programada' && <p className="font-semibold">{relativo(c.inicio)}</p>}
          {c.estado === 'cerrada' && pct !== null && (
            <p>
              <span className="font-cond text-2xl font-bold tabular-nums">{pct}%</span>
              <span className="block text-tinta-tenue">asistencia</span>
            </p>
          )}
          {cancelada && <Insignia tono="alerta">Cancelada</Insignia>}
          {!c.obligatoria && c.estado === 'programada' && <p className="text-tinta-tenue">Voluntaria</p>}
        </div>
      </Link>
    </li>
  );
}
