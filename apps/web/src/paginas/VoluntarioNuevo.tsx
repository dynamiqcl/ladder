import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { crearVoluntarioSchema, ETIQUETAS, formatearRut, ROLES_SISTEMA, RolSistema, validarRut, Voluntario } from '@ladder/shared';
import { Aviso, Boton, Campo, Encabezado, Entrada, EnlaceBoton, Selector } from '../componentes/ui';
import { api } from '../lib/api';
import { useSesion } from '../lib/sesion';

export function VoluntarioNuevo() {
  const navegar = useNavigate();
  const qc = useQueryClient();
  const { activa } = useSesion();
  const [f, setF] = useState({
    rut: '',
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '',
    fechaNacimiento: '',
    numeroRegistro: '',
    cargo: '',
    rol: 'voluntario' as RolSistema,
    fechaIngreso: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' }),
  });
  const [errores, setErrores] = useState<Record<string, string>>({});

  const crear = useMutation({
    mutationFn: (cuerpo: unknown) => api<Voluntario>('/voluntarios', { metodo: 'POST', cuerpo }),
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ['voluntarios'] });
      qc.invalidateQueries({ queryKey: ['panel'] });
      navegar(`/voluntarios/${v.personaId}`, { replace: true });
    },
  });

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  function enviar(e: FormEvent) {
    e.preventDefault();
    const r = crearVoluntarioSchema.safeParse(f);
    if (!r.success) {
      setErrores(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrores({});
    crear.mutate(r.data);
  }

  // Un oficial no puede crear administradores.
  const roles = ROLES_SISTEMA.filter((r) => r !== 'admin' || activa?.rol === 'admin');

  return (
    <>
      <Encabezado titulo="Agregar voluntario" bajada="Si la persona ya estuvo en otra compañía, se reutiliza su ficha por RUT." />
      <form onSubmit={enviar} className="max-w-2xl space-y-8" noValidate>
        {crear.error && <Aviso>{crear.error.message}</Aviso>}

        <fieldset className="space-y-5">
          <legend className="mb-3 font-cond text-2xl font-bold">Datos personales</legend>
          <Campo etiqueta="RUT" error={errores.rut}>
            <Entrada
              value={f.rut}
              onChange={(e) => set('rut', e.target.value)}
              onBlur={() => validarRut(f.rut) && set('rut', formatearRut(f.rut))}
              placeholder="12.345.678-5"
              aria-invalid={!!errores.rut}
              className="max-w-56"
              autoFocus
            />
          </Campo>
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo etiqueta="Nombres" error={errores.nombres}>
              <Entrada value={f.nombres} onChange={(e) => set('nombres', e.target.value)} aria-invalid={!!errores.nombres} />
            </Campo>
            <Campo etiqueta="Apellidos" error={errores.apellidos}>
              <Entrada value={f.apellidos} onChange={(e) => set('apellidos', e.target.value)} aria-invalid={!!errores.apellidos} />
            </Campo>
            <Campo etiqueta="Correo" error={errores.email} ayuda="Para recibir las citaciones.">
              <Entrada type="email" value={f.email} onChange={(e) => set('email', e.target.value)} aria-invalid={!!errores.email} />
            </Campo>
            <Campo etiqueta="Teléfono" error={errores.telefono}>
              <Entrada type="tel" value={f.telefono} onChange={(e) => set('telefono', e.target.value)} placeholder="+56 9 1234 5678" />
            </Campo>
            <Campo etiqueta="Fecha de nacimiento" error={errores.fechaNacimiento}>
              <Entrada type="date" value={f.fechaNacimiento} onChange={(e) => set('fechaNacimiento', e.target.value)} />
            </Campo>
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="mb-3 font-cond text-2xl font-bold">En la compañía</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo etiqueta="Fecha de ingreso" error={errores.fechaIngreso}>
              <Entrada type="date" value={f.fechaIngreso} onChange={(e) => set('fechaIngreso', e.target.value)} aria-invalid={!!errores.fechaIngreso} />
            </Campo>
            <Campo etiqueta="N.º de registro" error={errores.numeroRegistro}>
              <Entrada value={f.numeroRegistro} onChange={(e) => set('numeroRegistro', e.target.value)} />
            </Campo>
            <Campo etiqueta="Cargo" ayuda="Opcional: Teniente 1°, Secretario, Maquinista…">
              <Entrada value={f.cargo} onChange={(e) => set('cargo', e.target.value)} />
            </Campo>
            <Campo etiqueta="Permisos en Ladder" ayuda="Oficial: crea citaciones y pasa lista.">
              <Selector value={f.rol} onChange={(e) => set('rol', e.target.value)}>
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {ETIQUETAS.rol[r]}
                  </option>
                ))}
              </Selector>
            </Campo>
          </div>
        </fieldset>

        <div className="flex gap-3">
          <Boton type="submit" disabled={crear.isPending}>
            {crear.isPending ? 'Agregando…' : 'Agregar a la nómina'}
          </Boton>
          <EnlaceBoton to="/voluntarios" variante="secundario">
            Volver
          </EnlaceBoton>
        </div>
      </form>
    </>
  );
}
