import { NavLink, Outlet } from 'react-router';
import { ETIQUETAS } from '@ladder/shared';
import { useSesion } from '../lib/sesion';
import { cx } from './ui';
import { Logo } from './Logo';

interface Seccion {
  a: string;
  texto: string;
  icono: string;
  soloGestion?: boolean;
}

// Íconos de línea simples (24x24) para no depender de una librería.
const SECCIONES: Seccion[] = [
  { a: '/', texto: 'Inicio', icono: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  { a: '/citaciones', texto: 'Citaciones', icono: 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5' },
  { a: '/voluntarios', texto: 'Voluntarios', icono: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0-1-5.8M21 20a6 6 0 0 0-4-5.6', soloGestion: true },
];

function Icono({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Estructura de la app: barra lateral en escritorio, barra inferior en el celular. */
export function Marco() {
  const { usuario, activa, puedeGestionar, elegirOrganizacion, salir } = useSesion();
  const secciones = SECCIONES.filter((s) => !s.soloGestion || puedeGestionar);
  const varias = (usuario?.membresias.length ?? 0) > 1;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr]">
      <aside className="hidden bg-tinta text-papel md:block">
        <div className="flex flex-col md:sticky md:top-0 md:h-dvh">
          <div className="px-6 pt-7 pb-6">
            <Logo claro />
          </div>

          <div className="mx-4 rounded-md bg-white/5 px-3 py-3">
            <p className="font-cond text-lg leading-tight font-semibold">{activa?.organizacion.nombreCorto ?? activa?.organizacion.nombre}</p>
            <p className="mt-0.5 text-sm text-papel/60">{activa?.organizacion.padreNombre}</p>
            {varias && (
              <button onClick={() => elegirOrganizacion('')} className="mt-2 text-sm font-semibold text-papel/80 underline underline-offset-2 hover:text-white">
                Cambiar de compañía
              </button>
            )}
          </div>

          <nav className="mt-6 flex flex-col gap-1 px-3" aria-label="Principal">
            {secciones.map((s) => (
              <NavLink
                key={s.a}
                to={s.a}
                end={s.a === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex items-center gap-3 rounded-md px-3 py-2.5 font-semibold transition-colors',
                    isActive ? 'bg-papel text-tinta' : 'text-papel/75 hover:bg-white/5 hover:text-white',
                  )
                }
              >
                <Icono d={s.icono} />
                {s.texto}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto border-t border-white/10 px-6 py-5">
            <p className="font-semibold">{usuario?.persona.nombres} {usuario?.persona.apellidos.split(' ')[0]}</p>
            <p className="text-sm text-papel/60">
              {activa?.cargo ?? ETIQUETAS.rol[activa?.rol ?? 'voluntario']}
            </p>
            <button onClick={salir} className="mt-3 text-sm font-semibold text-papel/80 underline underline-offset-2 hover:text-white">
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Celular: barra superior */}
      <header className="sticky top-0 z-20 flex items-center justify-between bg-tinta px-4 py-3 text-papel md:hidden">
        <Logo claro tamano={24} />
        <button
          onClick={() => (varias ? elegirOrganizacion('') : salir())}
          className="max-w-[55%] truncate text-right text-sm font-semibold text-papel/85"
        >
          {varias ? activa?.organizacion.nombreCorto : 'Salir'}
        </button>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 sm:px-8 md:pt-10 md:pb-16">
        <Outlet />
      </main>

      {/* Celular: barra inferior al alcance del pulgar */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-linea bg-blanco md:hidden" aria-label="Principal">
        {secciones.map((s) => (
          <NavLink
            key={s.a}
            to={s.a}
            end={s.a === '/'}
            className={({ isActive }) =>
              cx('flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold', isActive ? 'text-rojo' : 'text-tinta-suave')
            }
          >
            <Icono d={s.icono} />
            {s.texto}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
