const VALUES = [500, 100, 50, 25, 10, 5, 1];
export function chipStack(amount: number, max = 5) {
  const chips: number[] = [];
  let rest = Math.floor(amount);
  for (const value of VALUES)
    while (rest >= value && chips.length < max) {
      chips.push(value);
      rest -= value;
    }
  return chips;
}
/** A decorative stack; the amount is always written next to it. */
export function ChipStack({ amount, max }: { amount: number; max?: number }) {
  const chips = chipStack(amount, max);
  const height = 21 + chips.length * 6;
  return (
    <svg
      className="chip-stack"
      viewBox={`0 0 44 ${height}`}
      style={{ aspectRatio: `44 / ${height}` }}
      aria-hidden="true"
      focusable="false"
    >
      {chips.map((value, i) => {
        const y = height - 17 - i * 6;
        return (
          <g key={i} className={`chip-${value}`}>
            <path d={`M2 ${y}v6a20 9 0 0 0 40 0v-6Z`} fill="var(--chip-dark)" />
            <path
              d={`M9 ${y + 7}v6M20 ${y + 9}v6M33 ${y + 7.5}v6`}
              stroke="#efe4c9"
              strokeWidth="5"
            />
            <ellipse cx="22" cy={y} rx="20" ry="9" fill="var(--chip)" />
            <ellipse
              cx="22"
              cy={y}
              rx="17.5"
              ry="7.6"
              fill="none"
              stroke="#efe4c9"
              strokeWidth="2.6"
              strokeDasharray="7 7"
            />
            <ellipse cx="22" cy={y} rx="12.5" ry="5.2" fill="var(--chip-light)" />
          </g>
        );
      })}
    </svg>
  );
}
