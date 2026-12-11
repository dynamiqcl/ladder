/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API. Por defecto /api (proxy de Vite en local, CloudFront en AWS). */
  readonly VITE_API_URL?: string;
}
