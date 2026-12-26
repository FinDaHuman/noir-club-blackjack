import { useId } from 'react';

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

/** A chip seen from above, for the bet buttons. The denomination is written over its inlay. */
export function ChipFace() {
  const id = useId();
  const face = (
    <>
      <circle cx="50" cy="50" r="49" fill="var(--chip)" />
      {/* Six clay inserts, each with a stripe of the chip's own colour. */}
      <g fill="none">
        <circle
          cx="50"
          cy="50"
          r="42.5"
          pathLength="60"
          stroke="var(--chip-spot)"
          strokeWidth="13"
          strokeDasharray="4.4 5.6"
          strokeDashoffset="2.2"
        />
        <circle
          cx="50"
          cy="50"
          r="42.5"
          pathLength="60"
          stroke="var(--chip)"
          strokeWidth="13"
          strokeDasharray="1.1 8.9"
          strokeDashoffset="0.55"
        />
      </g>
    </>
  );
  return (
    <svg className="chip-face" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}light`} x1="0.2" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.36" />
        </linearGradient>
        <radialGradient id={`${id}inlay`} cx="0.38" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#e3d5b4" />
        </radialGradient>
      </defs>
      <g transform="translate(0 7)">
        {face}
        <circle cx="50" cy="50" r="49" fill="#000" opacity="0.48" />
      </g>
      {face}
      <circle cx="50" cy="50" r="49" fill={`url(#${id}light)`} />
      <circle cx="50" cy="50" r="48.2" fill="none" stroke="#fff" strokeOpacity="0.3" />
      {/* The recessed centre: a dark lip, a beaded ring, then the printed inlay. */}
      <circle cx="50" cy="50" r="35.5" fill="var(--chip-dark)" />
      <circle
        cx="50"
        cy="50"
        r="33.2"
        pathLength="72"
        fill="none"
        stroke="#e8cd8f"
        strokeWidth="1.8"
        strokeDasharray="1 1"
      />
      <circle cx="50" cy="50" r="30.5" fill={`url(#${id}inlay)`} />
      <circle
        cx="50"
        cy="50"
        r="28.3"
        fill="none"
        stroke="var(--chip)"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
    </svg>
  );
}

const RX = 20;
const RY = 8.6;
const THICK = 5;
const STEP = 5.6;
const point = (angle: number, scale: number, x: number, y: number) =>
  `${(x + Math.cos(angle) * RX * scale).toFixed(2)} ${(y + Math.sin(angle) * RY * scale).toFixed(2)}`;
/** The six inserts of a chip seen at an angle: on its face, and where they wrap down its edge. */
function inserts(turn: number, x: number, y: number) {
  let top = '';
  let side = '';
  for (let i = 0; i < 6; i++) {
    const middle = (turn + (i * Math.PI) / 3) % (Math.PI * 2);
    const from = middle - 0.22;
    const to = middle + 0.22;
    top += `M${point(from, 1, x, y)}A${RX} ${RY} 0 0 1 ${point(to, 1, x, y)}L${point(to, 0.74, x, y)}L${point(from, 0.74, x, y)}Z`;
    const left = Math.max(0, from);
    const right = Math.min(Math.PI, to);
    if (left < right)
      side += `M${point(left, 1, x, y)}A${RX} ${RY} 0 0 1 ${point(right, 1, x, y)}v${THICK}A${RX} ${RY} 0 0 0 ${point(left, 1, x, y + THICK)}Z`;
  }
  return { top, side };
}

/** A decorative stack; the amount is always written next to it. */
export function ChipStack({
  amount,
  max,
  className = '',
}: {
  amount: number;
  max?: number;
  className?: string;
}) {
  const id = useId();
  const chips = chipStack(amount, max);
  const height = 2 * RY + THICK + 2 + Math.max(0, chips.length - 1) * STEP;
  return (
    <svg
      className={`chip-stack ${className}`}
      viewBox={`0 0 44 ${height}`}
      style={{ aspectRatio: `44 / ${height}` }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id}>
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {chips.map((value, i) => {
        // Nobody stacks chips perfectly: each is turned, and sits a hair off centre.
        const x = 22 + [0, 0.7, -0.6, 0.4, -0.8, 0.5][i % 6];
        const y = height - RY - THICK - 1 - i * STEP;
        const { top, side } = inserts(0.35 + i * 0.83, x, y);
        const wall = `M${x - RX} ${y}v${THICK}a${RX} ${RY} 0 0 0 ${RX * 2} 0v${-THICK}Z`;
        return (
          // Keyed by value, so only the chips that change drop onto the stack.
          <g
            key={`${i}-${value}`}
            className={`stacked-chip chip-${value}`}
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <path d={wall} fill="var(--chip)" />
            <path d={side} fill="var(--chip-spot)" />
            <path d={wall} fill={`url(#${id})`} />
            <ellipse cx={x} cy={y} rx={RX} ry={RY} fill="var(--chip-light)" />
            <path d={top} fill="var(--chip-spot)" />
            <ellipse
              cx={x}
              cy={y}
              rx={RX - 0.3}
              ry={RY - 0.3}
              fill="none"
              stroke="#fff"
              strokeOpacity="0.35"
              strokeWidth="0.6"
            />
            <ellipse cx={x} cy={y} rx="14" ry="6" fill="var(--chip-dark)" />
            <ellipse cx={x} cy={y + 0.3} rx="12.4" ry="5.2" fill="#f3e8cd" />
            <ellipse
              cx={x}
              cy={y + 0.3}
              rx="9"
              ry="3.6"
              fill="none"
              stroke="var(--chip)"
              strokeWidth="1"
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Tosses a copy of the tapped chip onto the betting spot, when the table is showing one. */
export function tossChip(button: HTMLElement) {
  const spot = document.querySelector('.bet-spot');
  if (
    !spot ||
    button.closest('.reduce-motion') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  document.querySelectorAll('.chip-toss').forEach((old) => old.remove());
  const from = button.getBoundingClientRect();
  const flight = document.createElement('div');
  flight.className = `chip-toss ${button.dataset.chip}`;
  flight.setAttribute('aria-hidden', 'true');
  flight.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
  for (const part of button.children) flight.append(part.cloneNode(true));
  document.body.append(flight);
  // Wait for the new bet to render: its stack may have a different height.
  requestAnimationFrame(() => {
    const stack = spot.querySelector('.chip-stack');
    if (!stack) return flight.remove();
    const to = stack.getBoundingClientRect();
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top + to.height / 2 - from.top - from.height / 2;
    const scale = to.width / from.width;
    const duration = 400;
    // The real stack stays hidden until the chip has landed on it.
    const hidden = stack.animate([{ opacity: 0 }, { opacity: 0 }], { duration, fill: 'forwards' });
    // One arc without a pause. The tilt stays small, so the number can always be read, and the
    // chip levels out before it flattens to the angle of the stack.
    const steps = 20;
    const path = Array.from({ length: steps + 1 }, (_, i) => {
      const p = 1 - (1 - i / steps) ** 1.5;
      const land = Math.max(0, (p - 0.55) / 0.45);
      const size = 1 + (scale - 1) * p + 0.12 * Math.sin(Math.PI * p);
      const lift = 44 * 4 * p * (1 - p);
      const tilt = 14 * Math.sin(Math.PI * Math.min(1, p / 0.8));
      return {
        transform: `translate(${x * p}px, ${y * p - lift}px) scale(${size}, ${size * (1 - 0.55 * land * land)}) rotate(${tilt}deg)`,
      };
    });
    const toss = flight.animate(path, { duration, fill: 'forwards' });
    toss.onfinish = toss.oncancel = () => {
      flight.remove();
      hidden.cancel();
      stack.animate(
        [
          { transform: 'translateY(-5px)' },
          { transform: 'translateY(1px) scale(1.05, 0.94)', offset: 0.55 },
          { transform: 'none' },
        ],
        { duration: 190, easing: 'ease-out' },
      );
    };
  });
}
