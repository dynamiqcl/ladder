/** Evento de dominio tal como sale del outbox. */
export interface EventoDominio<P = Record<string, unknown>> {
  id: string;
  tipo: string;
  organizacionId: string;
  payload: P;
  creadoEn: string;
}

/** Publica eventos hacia afuera de la transacción (bus local o Amazon EventBridge). */
export interface PublicadorEventos {
  publicar(evento: EventoDominio): Promise<void>;
}

/**
 * Reacciona a un tipo de evento. En local se ejecuta dentro de la API; en AWS el
 * mismo código se empaqueta como función Lambda suscrita a una regla de EventBridge.
 */
export interface ManejadorEvento {
  readonly tipos: readonly string[];
  manejar(evento: EventoDominio): Promise<void>;
}

export const PUBLICADOR_EVENTOS = Symbol('PUBLICADOR_EVENTOS');
export const MANEJADORES_EVENTOS = Symbol('MANEJADORES_EVENTOS');
