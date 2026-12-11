import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ESTADOS_MEMBRESIA, ETIQUETAS, EstadoMembresia, formatearRut, ROLES_SISTEMA, RolSistema, Voluntario } from '@ladder/shared';
import { Aviso, Boton, Campo, Cargando, EnlaceBoton, Entrada, Selector } from '../componentes/ui';
import { api } from '../lib/api';
import { fechaCorta } from '../lib/formato';
import { useSesion } from '../lib/sesion';

export function VoluntarioDetalle() {
  const { id = '' } = useParams();
  const { activa, usuario } = useSesion();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['voluntario', id], queryFn: () => api<Voluntario>(`/voluntarios/${id}`) });
  const [f, setF] = useState({ cargo: '', numeroRegistro: '', rol: 'voluntario' as RolSistema, estado: 'activo' as EstadoMembresia });
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    if (q.data) setF({ cargo: q.data.cargo ?? '', numeroRegistro: q.data.numeroRegistro ?? '', rol: q.data.rol, estado: q.data.estado });
  }, [q.data]);

  const guardar = useMutation({
    mutationFn: () => api<Voluntario>(`/voluntarios/${id}/membresia`, { metodo: 'PATCH', cuerpo: f }),
    onSuccess: (v) => {
      qc.setQueryData(['voluntario', id], v);
      qc.invalidateQueries({ queryKey: ['voluntarios'] });
      setGuardado(true);
    },
  });

  if (q.isPending) return <Cargando />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  const v = q.data;
  const esAdmin = activa?.rol === 'admin';
  const soyYo = usuario?.persona.id === v.personaId;
  const puedeEditar = esAdmin || v.rol !== 'admin';

  function enviar(e: FormEvent) {
    e.preventDefault();
    setGuardado(false);
    guardar.mutate();
  }

  return (
    <>
      <header className="mb-8">
        <h1 className="font-cond text-4xl leading-none font-bold tracking-tight sm:text-5xl">
          {v.nombres} {v.apellidos}
        </h1>
        <p className="mt-2 text-tinta-suave tabular-nums">
          {formatearRut(v.rut)} · {ETIQUETAS.estadoMembresia[v.estado]} desde {fechaCorta(v.fechaIngreso)}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <form onSubmit={enviar} className="space-y-5" noValidate>
          <h2 className="font-cond text-2xl font-bold">En la compañía</h2>
          {guardar.error && <Aviso>{guardar.error.message}</Aviso>}
          {guardado && <Aviso tipo="info">Cambios guardados.</Aviso>}
          {!puedeEditar && <Aviso tipo="info">Solo un administrador puede modificar a otro administrador.</Aviso>}

          <fieldset disabled={!puedeEditar || guardar.isPending} className="grid gap-5 sm:grid-cols-2">
            <Campo etiqueta="Cargo">
              <Entrada value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} placeholder="Sin cargo" />
            </Campo>
            <Campo etiqueta="N.º de registro">
              <Entrada value={f.numeroRegistro} onChange={(e) => setF({ ...f, numeroRegistro: e.target.value })} />
            </Campo>
            <Campo etiqueta="Estado" ayuda={f.estado === 'retirado' ? 'Se registra la fecha de salida de hoy.' : undefined}>
              <Selector value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value as EstadoMembresia })}>
                {ESTADOS_MEMBRESIA.map((e) => (
                  <option key={e} value={e}>
                    {ETIQUETAS.estadoMembresia[e]}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta="Permisos en Ladder" ayuda={soyYo ? 'No puedes cambiar tus propios permisos.' : undefined}>
              <Selector value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value as RolSistema })} disabled={soyYo}>
                {ROLES_SISTEMA.filter((r) => r !== 'admin' || esAdmin || v.rol === 'admin').map((r) => (
                  <option key={r} value={r}>
                    {ETIQUETAS.rol[r]}
                  </option>
                ))}
              </Selector>
            </Campo>
          </fieldset>

          <div className="flex gap-3">
            <Boton type="submit" disabled={!puedeEditar || guardar.isPending}>
              {guardar.isPending ? 'Guardando…' : 'Guardar cambios'}
            </Boton>
            <EnlaceBoton to="/voluntarios" variante="secundario">
              Volver a la nómina
            </EnlaceBoton>
          </div>
        </form>

        <aside className="h-fit rounded-lg border border-linea bg-blanco p-5">
          <h2 className="font-cond text-xl font-bold">Contacto</h2>
          <dl className="mt-3 space-y-3 text-sm">
            <div>
              <dt className="text-tinta-tenue">Correo</dt>
              <dd className="font-semibold break-all">{v.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-tinta-tenue">Teléfono</dt>
              <dd className="font-semibold">{v.telefono ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-tinta-tenue">Asistencia (90 días)</dt>
              <dd className="font-cond text-3xl font-bold tabular-nums">{v.asistenciaPct90d === null ? '—' : `${v.asistenciaPct90d}%`}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </>
  );
}
