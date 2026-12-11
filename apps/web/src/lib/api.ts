import { HEADER_ORGANIZACION } from '@ladder/shared';
import { almacen } from './almacen';

/** En local Vite redirige /api a la API; en AWS CloudFront enruta /api/* al balanceador. */
const BASE = import.meta.env.VITE_API_URL ?? '/api';

export const CLAVE_TOKEN = 'ladder.token';
export const CLAVE_ORG = 'ladder.organizacion';

export class ErrorApi extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly detalles?: Array<{ campo: string; mensaje: string }>,
  ) {
    super(message);
  }
}

let alExpirar: (() => void) | null = null;
/** El proveedor de sesión registra qué hacer si el token deja de ser válido. */
export function registrarAlExpirar(fn: () => void) {
  alExpirar = fn;
}

export async function api<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; sinOrg?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = almacen.leer(CLAVE_TOKEN);
  const org = almacen.leer(CLAVE_ORG);
  if (token) headers.authorization = `Bearer ${token}`;
  if (org && !opciones.sinOrg) headers[HEADER_ORGANIZACION] = org;
  if (opciones.cuerpo !== undefined) headers['content-type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${BASE}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers,
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(0, 'No hay conexión con el servidor. Revisa que la API esté corriendo.');
  }

  if (res.status === 401 && token) alExpirar?.();
  const datos = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    throw new ErrorApi(res.status, datos?.message ?? `Error ${res.status}`, datos?.detalles);
  }
  return datos as T;
}
