import { ButtonHTMLAttributes, forwardRef, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router';
import { ETIQUETAS, EstadoAsistencia } from '@ladder/shared';
import { dia, mes } from '../lib/formato';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

type Variante = 'principal' | 'secundario' | 'fantasma';
const VARIANTES: Record<Variante, string> = {
  principal: 'bg-rojo text-white hover:bg-rojo-oscuro disabled:bg-tinta-tenue',
  secundario: 'bg-blanco text-tinta border border-linea hover:border-tinta-suave disabled:text-tinta-tenue',
  fantasma: 'text-tinta-suave hover:text-tinta hover:bg-tinta/5',
};

export function Boton({ variante = 'principal', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors disabled:cursor-not-allowed',
        VARIANTES[variante],
        className,
      )}
      {...props}
    />
  );
}

export function EnlaceBoton({ to, children, variante = 'principal' }: { to: string; children: ReactNode; variante?: Variante }) {
  return (
    <Link to={to} className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors', VARIANTES[variante])}>
      {children}
    </Link>
  );
}

const claseControl =
  'w-full rounded-md border border-linea bg-blanco px-3 py-2.5 text-base text-tinta placeholder:text-tinta-tenue focus:border-tinta focus:outline-none aria-[invalid=true]:border-rojo';

export function Campo({ etiqueta, error, ayuda, children }: { etiqueta: string; error?: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-tinta">{etiqueta}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-sm font-medium text-rojo">{error}</span>
      ) : ayuda ? (
        <span className="mt-1 block text-sm text-tinta-tenue">{ayuda}</span>
      ) : null}
    </label>
  );
}

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Entrada({ className, ...p }, ref) {
  return <input ref={ref} className={cx(claseControl, className)} {...p} />;
});

export function Selector({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(claseControl, 'appearance-auto', className)} {...p} />;
}

export function AreaTexto({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(claseControl, 'min-h-24', className)} {...p} />;
}

export function Aviso({ tipo = 'error', children }: { tipo?: 'error' | 'info'; children: ReactNode }) {
  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={cx(
        'rounded-md border-l-4 px-4 py-3 text-sm',
        tipo === 'error' ? 'border-rojo bg-rojo/5 text-rojo-oscuro' : 'border-justificado bg-justificado/5 text-tinta',
      )}
    >
      {children}
    </div>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <p className="py-10 text-center text-tinta-tenue" role="status">
      {texto}
    </p>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-linea px-6 py-10 text-center">
      <p className="font-cond text-xl font-semibold text-tinta">{titulo}</p>
      {children && <div className="mt-2 text-tinta-suave">{children}</div>}
    </div>
  );
}

/** Encabezado de página: título en rotulación condensada y acciones a la derecha. */
export function Encabezado({ titulo, bajada, acciones }: { titulo: string; bajada?: ReactNode; acciones?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-cond text-4xl leading-none font-bold tracking-tight text-tinta sm:text-5xl">{titulo}</h1>
        {bajada && <p className="mt-2 text-tinta-suave">{bajada}</p>}
      </div>
      {acciones && <div className="flex gap-2">{acciones}</div>}
    </header>
  );
}

/** Hoja de calendario: día grande y mes, como el calendario del cuartel. */
export function BloqueFecha({ iso, apagado }: { iso: string; apagado?: boolean }) {
  return (
    <div
      className={cx(
        'flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-md border text-center',
        apagado ? 'border-linea bg-papel text-tinta-tenue' : 'border-tinta bg-blanco text-tinta',
      )}
    >
      <span className={cx('w-full py-0.5 text-xs font-semibold capitalize', apagado ? 'bg-linea' : 'bg-tinta text-white')}>{mes(iso)}</span>
      <span className="font-cond py-1 text-2xl leading-none font-bold">{dia(iso)}</span>
    </div>
  );
}

export const COLOR_ASISTENCIA: Record<EstadoAsistencia, string> = {
  presente: 'bg-presente',
  atrasado: 'bg-atrasado',
  justificado: 'bg-justificado',
  ausente: 'bg-ausente',
};

/** Barra apilada con la distribución de asistencia de una citación. */
export function BarraAsistencia({ conteo }: { conteo: Record<EstadoAsistencia, number> & { sinRegistro: number } }) {
  const estados: EstadoAsistencia[] = ['presente', 'atrasado', 'justificado', 'ausente'];
  const total = estados.reduce((s, e) => s + conteo[e], 0) + conteo.sinRegistro;
  if (!total) return null;
  const resumen = estados.map((e) => `${conteo[e]} ${ETIQUETAS.estadoAsistencia[e].toLowerCase()}`).join(', ');
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-linea" role="img" aria-label={resumen} title={resumen}>
      {estados.map((e) =>
        conteo[e] ? <span key={e} className={COLOR_ASISTENCIA[e]} style={{ width: `${(100 * conteo[e]) / total}%` }} /> : null,
      )}
    </div>
  );
}

export function Insignia({ children, tono = 'neutro' }: { children: ReactNode; tono?: 'neutro' | 'bronce' | 'alerta' }) {
  const tonos = {
    neutro: 'bg-tinta/5 text-tinta-suave',
    bronce: 'bg-bronce-claro text-bronce',
    alerta: 'bg-rojo/10 text-rojo-oscuro',
  };
  return <span className={cx('inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold', tonos[tono])}>{children}</span>;
}

export { cx };
