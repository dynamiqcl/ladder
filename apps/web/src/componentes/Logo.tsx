/** Marca de Ladder: dos largueros y tres peldaños; el último en rojo carro. */
export function Logo({ claro = false, tamano = 28 }: { claro?: boolean; tamano?: number }) {
  const trazo = claro ? '#f4f5f7' : '#14213d';
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={tamano} height={tamano} viewBox="0 0 32 32" aria-hidden="true">
        <path d="M11 4v24M21 4v24" stroke={trazo} strokeWidth="2.75" strokeLinecap="round" />
        <path d="M11 10h10M11 16h10" stroke={trazo} strokeWidth="2.75" strokeLinecap="round" />
        <path d="M11 22h10" stroke="#c8102e" strokeWidth="2.75" strokeLinecap="round" />
      </svg>
      <span className={`font-cond text-2xl leading-none font-bold tracking-wide ${claro ? 'text-papel' : 'text-tinta'}`}>Ladder</span>
    </span>
  );
}
