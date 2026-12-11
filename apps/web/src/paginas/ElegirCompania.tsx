import { ETIQUETAS } from '@ladder/shared';
import { Logo } from '../componentes/Logo';
import { Vacio } from '../componentes/ui';
import { useSesion } from '../lib/sesion';

export function ElegirCompania() {
  const { usuario, elegirOrganizacion, salir } = useSesion();
  const membresias = usuario?.membresias ?? [];

  return (
    <div className="mx-auto max-w-xl px-6 py-12">
      <Logo />
      <h1 className="mt-10 font-cond text-4xl font-bold">Hola, {usuario?.persona.nombres}</h1>
      <p className="mt-2 text-tinta-suave">¿En qué compañía vas a trabajar?</p>

      {membresias.length === 0 ? (
        <div className="mt-8">
          <Vacio titulo="No tienes una membresía activa">Pide a un oficial de tu compañía que te agregue a la dotación.</Vacio>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-linea overflow-hidden rounded-lg border border-linea bg-blanco">
          {membresias.map((m) => (
            <li key={m.organizacion.id}>
              <button
                onClick={() => elegirOrganizacion(m.organizacion.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-papel"
              >
                <span className="min-w-0">
                  <span className="block font-cond text-xl leading-tight font-semibold">{m.organizacion.nombre}</span>
                  <span className="mt-0.5 block text-sm text-tinta-suave">{m.organizacion.padreNombre}</span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <span className="block font-semibold text-bronce">{m.cargo ?? ETIQUETAS.rol[m.rol]}</span>
                  <span className="block text-tinta-tenue">{ETIQUETAS.rol[m.rol]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button onClick={salir} className="mt-8 text-sm font-semibold text-tinta-suave underline underline-offset-2">
        Cerrar sesión
      </button>
    </div>
  );
}
