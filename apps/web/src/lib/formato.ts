const ZONA = 'America/Santiago';

const fmtDia = new Intl.DateTimeFormat('es-CL', { day: 'numeric', timeZone: ZONA });
const fmtMes = new Intl.DateTimeFormat('es-CL', { month: 'short', timeZone: ZONA });
const fmtDiaSemana = new Intl.DateTimeFormat('es-CL', { weekday: 'long', timeZone: ZONA });
const fmtHora = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
const fmtLarga = new Intl.DateTimeFormat('es-CL', { dateStyle: 'full', timeStyle: 'short', hour12: false, timeZone: ZONA });
const fmtCorta = new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA });

export const dia = (iso: string) => fmtDia.format(new Date(iso));
export const mes = (iso: string) => fmtMes.format(new Date(iso)).replace('.', '');
export const diaSemana = (iso: string) => fmtDiaSemana.format(new Date(iso));
export const hora = (iso: string) => fmtHora.format(new Date(iso));
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const fechaLarga = (iso: string) => mayuscula(fmtLarga.format(new Date(iso)));
export const fechaCorta = (iso: string) => fmtCorta.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

/** "en 3 días", "mañana", "hoy", "hace 2 días" */
export function relativo(iso: string): string {
  const unDia = 86_400_000;
  const hoy = new Date(new Date().toLocaleDateString('en-CA', { timeZone: ZONA })).getTime();
  const fecha = new Date(new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA })).getTime();
  const dias = Math.round((fecha - hoy) / unDia);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  if (dias === -1) return 'ayer';
  return dias > 0 ? `en ${dias} días` : `hace ${-dias} días`;
}

/** Valor para <input type="datetime-local"> a partir de una fecha. */
export function aInputFecha(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const nombreCompleto = (p: { nombres: string; apellidos: string }) => `${p.nombres} ${p.apellidos}`;
