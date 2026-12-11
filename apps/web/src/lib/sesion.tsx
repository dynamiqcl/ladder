import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoginRespuesta, MiMembresia, SesionUsuario } from '@ladder/shared';
import { almacen } from './almacen';
import { api, CLAVE_ORG, CLAVE_TOKEN, registrarAlExpirar } from './api';

interface ValorSesion {
  token: string | null;
  usuario: SesionUsuario | undefined;
  cargando: boolean;
  /** Membresía en la compañía activa (null si aún no elige). */
  activa: MiMembresia | null;
  puedeGestionar: boolean;
  iniciar(rut: string, password: string): Promise<void>;
  elegirOrganizacion(id: string): void;
  salir(): void;
}

const Contexto = createContext<ValorSesion | null>(null);

/**
 * Sesión del usuario. Hoy usa el login local de la API; con Amazon Cognito,
 * iniciar() se reemplaza por el flujo de Cognito (passkeys/OTP) y el resto no cambia:
 * la API solo necesita un token válido en el encabezado Authorization.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setToken] = useState(() => almacen.leer(CLAVE_TOKEN));
  const [orgId, setOrgId] = useState(() => almacen.leer(CLAVE_ORG));

  const salir = useCallback(() => {
    almacen.guardar(CLAVE_TOKEN, null);
    almacen.guardar(CLAVE_ORG, null);
    setToken(null);
    setOrgId(null);
    qc.clear();
  }, [qc]);

  useEffect(() => registrarAlExpirar(salir), [salir]);

  const consulta = useQuery({
    queryKey: ['sesion', token],
    queryFn: () => api<SesionUsuario>('/auth/sesion', { sinOrg: true }),
    enabled: !!token,
    staleTime: 5 * 60_000,
  });

  const usuario = consulta.data;
  const membresias = usuario?.membresias ?? [];

  // Si solo pertenece a una compañía, se elige sola.
  useEffect(() => {
    if (!usuario) return;
    const valida = membresias.some((m) => m.organizacion.id === orgId);
    if (!valida) {
      const unica = membresias.length === 1 ? membresias[0].organizacion.id : null;
      almacen.guardar(CLAVE_ORG, unica);
      setOrgId(unica);
    }
  }, [usuario]);

  const activa = membresias.find((m) => m.organizacion.id === orgId) ?? null;

  const valor = useMemo<ValorSesion>(
    () => ({
      token,
      usuario,
      cargando: !!token && consulta.isPending,
      activa,
      puedeGestionar: activa?.rol === 'admin' || activa?.rol === 'oficial',
      async iniciar(rut, password) {
        const r = await api<LoginRespuesta>('/auth/login', { metodo: 'POST', cuerpo: { rut, password }, sinOrg: true });
        almacen.guardar(CLAVE_TOKEN, r.token);
        setToken(r.token);
      },
      elegirOrganizacion(id) {
        almacen.guardar(CLAVE_ORG, id);
        setOrgId(id);
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'sesion' });
      },
      salir,
    }),
    [token, usuario, consulta.isPending, activa, salir, qc],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const v = useContext(Contexto);
  if (!v) throw new Error('useSesion fuera de ProveedorSesion');
  return v;
}
