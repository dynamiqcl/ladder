/**
 * Utilidades para el RUT chileno (Rol Único Tributario).
 * Formato canónico interno: cuerpo sin puntos + guion + DV en mayúscula, p. ej. "12345678-5".
 */

/** Quita puntos, guiones y espacios, y pasa la K a mayúscula. */
export function limpiarRut(valor: string): string {
  return valor.replace(/[^0-9kK]/g, '').toUpperCase();
}

/** Calcula el dígito verificador (módulo 11) de un cuerpo de RUT. */
export function calcularDv(cuerpo: string | number): string {
  const digitos = String(cuerpo).replace(/\D/g, '');
  let suma = 0;
  let multiplo = 2;
  for (let i = digitos.length - 1; i >= 0; i--) {
    suma += Number(digitos[i]) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/** true si el RUT (con o sin formato) tiene un DV correcto. */
export function validarRut(valor: string): boolean {
  const limpio = limpiarRut(valor);
  if (limpio.length < 2) return false;
  const cuerpo = limpio.slice(0, -1).replace(/^0+/, '');
  const dv = limpio.slice(-1);
  if (!/^\d{1,8}$/.test(cuerpo)) return false;
  return calcularDv(cuerpo) === dv;
}

/** Devuelve el RUT en formato canónico "12345678-5". Lanza error si es inválido. */
export function normalizarRut(valor: string): string {
  if (!validarRut(valor)) throw new Error(`RUT inválido: ${valor}`);
  const limpio = limpiarRut(valor);
  return `${Number(limpio.slice(0, -1))}-${limpio.slice(-1)}`;
}

/** Formato para mostrar: "12.345.678-5". */
export function formatearRut(valor: string): string {
  const limpio = limpiarRut(valor);
  if (limpio.length < 2) return valor;
  const cuerpo = String(Number(limpio.slice(0, -1))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cuerpo}-${limpio.slice(-1)}`;
}
