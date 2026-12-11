/** localStorage con try/catch: puede fallar en navegación privada o estar vacío. */
export const almacen = {
  leer(clave: string): string | null {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  },
  guardar(clave: string, valor: string | null) {
    try {
      if (valor === null) localStorage.removeItem(clave);
      else localStorage.setItem(clave, valor);
    } catch {
      /* sin almacenamiento: la sesión dura lo que dure la pestaña */
    }
  },
};
