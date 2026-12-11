import { FormEvent, useState } from 'react';
import { formatearRut, validarRut } from '@ladder/shared';
import { Logo } from '../componentes/Logo';
import { Aviso, Boton, Campo, Entrada } from '../componentes/ui';
import { useSesion } from '../lib/sesion';

const USUARIOS_PRUEBA = [
  ['11.111.111-1', 'Directora 1ª y oficial 2ª'],
  ['22.222.222-2', 'Capitán 1ª'],
  ['33.333.333-3', 'Voluntaria 1ª'],
  ['44.444.444-4', 'Director 2ª'],
] as const;

export function Ingreso() {
  const { iniciar } = useSesion();
  const [rut, setRut] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!validarRut(rut)) return setError('Revisa el RUT: el dígito verificador no coincide.');
    setError(null);
    setEnviando(true);
    try {
      await iniciar(rut, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
      setEnviando(false);
    }
  }

  return (
    <div className="grid min-h-dvh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-tinta px-8 py-10 text-papel md:px-12 md:py-14">
        <Logo claro tamano={34} />
        <div className="relative z-10 mt-16 md:mt-0">
          <p className="font-cond text-5xl leading-[0.95] font-bold tracking-tight md:text-7xl">
            La compañía
            <br />
            en orden.
          </p>
          <p className="mt-5 max-w-sm text-lg text-papel/70">Citaciones, lista y dotación de tu compañía de bomberos, en un solo lugar.</p>
        </div>
        {/* Peldaños de fondo: el único gesto decorativo de la pantalla */}
        <svg className="pointer-events-none absolute -right-10 -bottom-10 hidden h-[115%] origin-bottom rotate-[12deg] opacity-[0.08] md:block" viewBox="0 0 120 400" aria-hidden="true">
          <path d="M20 0v400M100 0v400" stroke="#f4f5f7" strokeWidth="6" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M20 ${20 + i * 45}h80`} stroke="#f4f5f7" strokeWidth="6" />
          ))}
        </svg>
        <p className="relative z-10 mt-10 hidden text-sm text-papel/50 md:block">Prototipo local · datos ficticios</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <form onSubmit={enviar} className="w-full max-w-sm space-y-5" noValidate>
          <h1 className="font-cond text-3xl font-bold">Ingresar</h1>
          {error && <Aviso>{error}</Aviso>}
          <Campo etiqueta="RUT">
            <Entrada
              value={rut}
              onChange={(e) => setRut(e.target.value)}
              onBlur={() => validarRut(rut) && setRut(formatearRut(rut))}
              placeholder="12.345.678-5"
              autoComplete="username"
              inputMode="text"
              required
              autoFocus
            />
          </Campo>
          <Campo etiqueta="Contraseña">
            <Entrada type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </Campo>
          <Boton type="submit" className="w-full" disabled={enviando || !rut || !password}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </Boton>

          {import.meta.env.DEV && (
            <div className="rounded-md border border-linea bg-blanco p-4 text-sm">
              <p className="font-semibold text-tinta">Usuarios de prueba · contraseña ladder123</p>
              <ul className="mt-2 space-y-1">
                {USUARIOS_PRUEBA.map(([r, quien]) => (
                  <li key={r}>
                    <button
                      type="button"
                      className="text-left text-tinta-suave hover:text-tinta"
                      onClick={() => {
                        setRut(r);
                        setPassword('ladder123');
                      }}
                    >
                      <span className="font-semibold text-tinta tabular-nums">{r}</span> · {quien}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
