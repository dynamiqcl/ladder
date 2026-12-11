/**
 * Contrato de autenticación. Hay dos implementaciones:
 *  - AuthLocal:   JWT firmado por la propia API (solo desarrollo).
 *  - AuthCognito: valida los tokens que emite Amazon Cognito (AWS).
 * El resto de la aplicación solo conoce este contrato.
 */
export interface IdentidadVerificada {
  personaId: string;
}

export interface ProveedorAuth {
  readonly nombre: 'local' | 'cognito';
  verificar(token: string): Promise<IdentidadVerificada>;
}

export const PROVEEDOR_AUTH = Symbol('PROVEEDOR_AUTH');
