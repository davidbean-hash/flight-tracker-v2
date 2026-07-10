const ALTITUDE_ITEMS = [
  { label: 'Ground', color: '#FBBF24' },
  { label: 'Low · < 3,000 m', color: '#F472B6' },
  { label: 'Mid · 3,000–9,000 m', color: '#A78BFA' },
  { label: 'High · > 9,000 m', color: '#22D3EE' },
] as const;

export default function AltitudeLegend() {
  return (
    <aside
      aria-label="Altitude legend"
      className="glass absolute bottom-5 left-5 z-10 px-4 py-3"
    >
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">
        Altitude
      </p>
      <ul className="grid gap-1.5">
        {ALTITUDE_ITEMS.map((item) => (
          <li
            className="flex items-center gap-2 text-xs text-white/75"
            key={item.label}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full shadow-[0_0_10px_currentColor]"
              style={{ backgroundColor: item.color, color: item.color }}
            />
            {item.label}
          </li>
        ))}
      </ul>
    </aside>
  );
}
