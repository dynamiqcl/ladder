import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ETIQUETAS, formatearRut, Voluntario } from '@ladder/shared';
import { Aviso, Cargando, cx, EnlaceBoton, Encabezado, Entrada, Insignia, Vacio } from '../componentes/ui';
import { api } from '../lib/api';

export function Voluntarios() {
  const q = useQuery({ queryKey: ['voluntarios'], queryFn: () => api<Voluntario[]>('/voluntarios') });
  const [filtro, setFiltro] = useState('');
  const [verTodos, setVerTodos] = useState(false);

  const lista = useMemo(() => {
    const t = filtro.trim().toLowerCase().replace(/\./g, '');
    return (q.data ?? [])
      .filter((v) => verTodos || v.estado === 'activo')
      .filter((v) => !t || `${v.nombres} ${v.apellidos} ${v.rut} ${v.cargo ?? ''} ${v.numeroRegistro ?? ''}`.toLowerCase().includes(t));
  }, [q.data, filtro, verTodos]);

  const activos = q.data?.filter((v) => v.estado === 'activo').length ?? 0;

  return (
    <>
      <Encabezado
        titulo="Voluntarios"
        bajada={q.data ? `${activos} activos de ${q.data.length} en la nómina` : 'Nómina de la compañía'}
        acciones={<EnlaceBoton to="/voluntarios/nuevo">Agregar voluntario</EnlaceBoton>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Entrada
          type="search"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          placeholder="Nombre, RUT, cargo o n.º de registro"
          className="max-w-sm"
          aria-label="Buscar voluntario"
        />
        <label className="flex items-center gap-2 text-sm font-semibold text-tinta-suave">
          <input type="checkbox" checked={verTodos} onChange={(e) => setVerTodos(e.target.checked)} className="size-4 accent-tinta" />
          Incluir honorarios, suspendidos y retirados
        </label>
      </div>

      {q.isPending ? (
        <Cargando />
      ) : q.isError ? (
        <Aviso>{q.error.message}</Aviso>
      ) : lista.length === 0 ? (
        <Vacio titulo={filtro ? `Nadie coincide con “${filtro}”` : 'La nómina está vacía'}>
          {!filtro && 'Agrega al primer voluntario de la compañía.'}
        </Vacio>
      ) : (
        <div className="overflow-hidden rounded-lg border border-linea bg-blanco">
          <table className="w-full text-left">
            <thead className="border-b border-linea bg-papel text-sm text-tinta-suave">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">Voluntario</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold md:table-cell">Registro</th>
                <th scope="col" className="hidden px-4 py-2.5 font-semibold sm:table-cell">Cargo</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold sm:px-5">Asistencia 90 días</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {lista.map((v) => (
                <tr key={v.personaId} className="hover:bg-papel">
                  <td className="px-4 py-3 sm:px-5">
                    <Link to={`/voluntarios/${v.personaId}`} className="font-semibold hover:underline">
                      {v.apellidos}, {v.nombres}
                    </Link>
                    <p className="text-sm text-tinta-tenue tabular-nums">
                      {formatearRut(v.rut)}
                      {v.estado !== 'activo' && (
                        <span className="ml-2">
                          <Insignia tono={v.estado === 'honorario' ? 'bronce' : 'neutro'}>{ETIQUETAS.estadoMembresia[v.estado]}</Insignia>
                        </span>
                      )}
                      {v.rol !== 'voluntario' && <span className="ml-2"><Insignia>{ETIQUETAS.rol[v.rol]}</Insignia></span>}
                    </p>
                    {v.cargo && <p className="text-sm font-semibold text-bronce sm:hidden">{v.cargo}</p>}
                  </td>
                  <td className="hidden px-4 py-3 text-tinta-suave tabular-nums md:table-cell">{v.numeroRegistro ?? '—'}</td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    {v.cargo ? <span className="font-semibold text-bronce">{v.cargo}</span> : <span className="text-tinta-tenue">—</span>}
                  </td>
                  <td className="px-4 py-3 sm:px-5">
                    <Porcentaje valor={v.asistenciaPct90d} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Porcentaje con una barra corta; bajo 60% se marca en rojo para que el oficial lo note. */
function Porcentaje({ valor }: { valor: number | null }) {
  if (valor === null) return <p className="text-right text-sm text-tinta-tenue">Sin actos</p>;
  const bajo = valor < 60;
  return (
    <div className="ml-auto flex max-w-40 items-center justify-end gap-3">
      <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-linea sm:block" aria-hidden="true">
        <div className={cx('h-full', bajo ? 'bg-ausente' : 'bg-presente')} style={{ width: `${valor}%` }} />
      </div>
      <span className={cx('w-12 text-right font-cond text-xl font-bold tabular-nums', bajo && 'text-ausente')}>{valor}%</span>
    </div>
  );
}
