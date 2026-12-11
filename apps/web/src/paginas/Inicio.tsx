import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ETIQUETAS, PanelInicio } from '@ladder/shared';
import { Aviso, BloqueFecha, Cargando, EnlaceBoton, Encabezado, Vacio } from '../componentes/ui';
import { api } from '../lib/api';
import { diaSemana, hora, relativo } from '../lib/formato';
import { useSesion } from '../lib/sesion';

export function Inicio() {
  const { usuario, puedeGestionar } = useSesion();
  const q = useQuery({ queryKey: ['panel'], queryFn: () => api<PanelInicio>('/panel') });

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  const p = q.data;
  const siguiente = p.proximasCitaciones[0];

  return (
    <>
      <Encabezado
        titulo={p.organizacion.nombreCorto ?? p.organizacion.nombre}
        bajada={`${p.organizacion.nombre} · ${p.organizacion.padreNombre ?? ''}`}
        acciones={puedeGestionar && <EnlaceBoton to="/citaciones/nueva">Nueva citación</EnlaceBoton>}
      />

      {/* Pizarra del cuartel: tres datos, sin adornos */}
      <dl className="grid grid-cols-3 divide-x divide-linea rounded-lg border border-linea bg-blanco">
        <Dato valor={p.voluntariosActivos} etiqueta="voluntarios activos" nota={`de ${p.voluntariosTotal} en la nómina`} />
        <Dato
          valor={p.asistenciaPromedio90d === null ? '—' : `${p.asistenciaPromedio90d}%`}
          etiqueta="asistencia"
          nota="actos obligatorios, 90 días"
        />
        <Dato valor={p.citacionesUltimos90d} etiqueta="actos cerrados" nota="últimos 90 días" />
      </dl>

      <section className="mt-10">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-cond text-2xl font-bold">Próximas citaciones</h2>
          <Link to="/citaciones" className="text-sm font-semibold text-tinta-suave underline underline-offset-2 hover:text-tinta">
            Ver todas
          </Link>
        </div>

        {!siguiente ? (
          <Vacio titulo="No hay citaciones programadas">
            {puedeGestionar ? 'Crea la próxima academia, reunión o guardia.' : 'Cuando tu compañía cite, aparecerá aquí.'}
          </Vacio>
        ) : (
          <ol className="divide-y divide-linea overflow-hidden rounded-lg border border-linea bg-blanco">
            {p.proximasCitaciones.map((c) => (
              <li key={c.id}>
                <Link to={`/citaciones/${c.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-papel sm:px-5">
                  <BloqueFecha iso={c.inicio} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.titulo}</p>
                    <p className="text-sm text-tinta-suave">
                      <span className="capitalize">{diaSemana(c.inicio)}</span> {hora(c.inicio)} · {c.lugar ?? 'Lugar por confirmar'}
                    </p>
                  </div>
                  <div className="hidden shrink-0 text-right text-sm sm:block">
                    <p className="font-semibold text-tinta">{relativo(c.inicio)}</p>
                    <p className="text-tinta-tenue">{ETIQUETAS.tipoCitacion[c.tipo]}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {!puedeGestionar && usuario && (
        <p className="mt-8 text-sm text-tinta-tenue">
          Ingresaste como voluntario: puedes ver las citaciones y tu propia asistencia.
        </p>
      )}
    </>
  );
}

function Dato({ valor, etiqueta, nota }: { valor: number | string; etiqueta: string; nota: string }) {
  return (
    <div className="px-3 py-4 sm:px-6 sm:py-5">
      <dt className="sr-only">{etiqueta}</dt>
      <dd>
        <span className="block font-cond text-4xl leading-none font-bold tabular-nums sm:text-5xl">{valor}</span>
        <span className="mt-1.5 block text-sm font-semibold text-tinta">{etiqueta}</span>
        <span className="hidden text-sm text-tinta-tenue sm:block">{nota}</span>
      </dd>
    </div>
  );
}
