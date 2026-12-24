import { createContext, useContext } from 'react';
import type { Card, Suit } from '../game';

/* Suits are drawn, not typed: ♥ and ♠ become colour emoji in some mobile fonts. */
export const SUIT_PATHS: Record<Suit, string> = {
  hearts:
    'M50 92C20 66 6 48 6 29 6 14 17 6 28 6c10 0 18 6 22 15C54 12 62 6 72 6c11 0 22 8 22 23 0 19-14 37-44 63Z',
  diamonds: 'M50 3c8 16 22 34 34 47-12 13-26 31-34 47C42 81 28 63 16 50 28 37 42 19 50 3Z',
  spades:
    'M50 4c6 16 42 34 42 58 0 14-10 22-21 22-8 0-14-4-18-10 1 10 5 17 13 22H34c8-5 12-12 13-22-4 6-10 10-18 10C18 84 8 76 8 62 8 38 44 20 50 4Z',
  clubs:
    'M50 5c12 0 21 9 21 20 0 7-3 12-8 16 3-1 6-2 9-2 12 0 21 9 21 20s-9 20-21 20c-8 0-15-4-19-11 1 12 5 21 13 27H34c8-6 12-15 13-27-4 7-11 11-19 11C16 79 7 70 7 59s9-20 21-20c3 0 6 1 9 2-5-4-8-9-8-16C29 14 38 5 50 5Z',
};
export function SuitIcon({ suit, className }: { suit: Suit; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <path d={SUIT_PATHS[suit]} fill="currentColor" />
    </svg>
  );
}
function Pip({ suit, x, y, size }: { suit: Suit; x: number; y: number; size: number }) {
  const flip = y > 72 ? ` rotate(180 ${size / 2} ${size / 2})` : '';
  return (
    <path
      d={SUIT_PATHS[suit]}
      transform={`translate(${x - size / 2} ${y - size / 2})${flip} scale(${size / 100})`}
      fill="currentColor"
    />
  );
}
// Traditional three-column pip layouts on a 100 × 144 card.
const [L, C, R] = [32, 50, 68];
const PIPS: Record<string, [number, number][]> = {
  '2': [
    [C, 27],
    [C, 117],
  ],
  '3': [
    [C, 27],
    [C, 72],
    [C, 117],
  ],
  '4': [
    [L, 27],
    [R, 27],
    [L, 117],
    [R, 117],
  ],
  '5': [
    [L, 27],
    [R, 27],
    [C, 72],
    [L, 117],
    [R, 117],
  ],
  '6': [
    [L, 27],
    [R, 27],
    [L, 72],
    [R, 72],
    [L, 117],
    [R, 117],
  ],
  '7': [
    [L, 27],
    [R, 27],
    [C, 49.5],
    [L, 72],
    [R, 72],
    [L, 117],
    [R, 117],
  ],
  '8': [
    [L, 27],
    [R, 27],
    [C, 49.5],
    [L, 72],
    [R, 72],
    [C, 94.5],
    [L, 117],
    [R, 117],
  ],
  '9': [
    [L, 27],
    [R, 27],
    [L, 57],
    [R, 57],
    [C, 72],
    [L, 87],
    [R, 87],
    [L, 117],
    [R, 117],
  ],
  '10': [
    [L, 27],
    [R, 27],
    [C, 42],
    [L, 57],
    [R, 57],
    [L, 87],
    [R, 87],
    [C, 102],
    [L, 117],
    [R, 117],
  ],
};
// Traditional English court cards, drawn by Adrian Kennard after Goodall & Son (CC0).
const COURTS = import.meta.glob('../courts/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
// Diamonds and clubs with the four-colour suits also applied to the small symbols in the robes.
const FOUR_COLOR_COURTS = import.meta.glob('../courts/four/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
export const FourColor = createContext(false);
const courtUrl = ({ rank, suit }: Card, fourColor: boolean) => {
  const file = `${rank}${suit[0].toUpperCase()}.svg`;
  return (fourColor && FOUR_COLOR_COURTS[`../courts/four/${file}`]) || COURTS[`../courts/${file}`];
};
/** Decoded before they are dealt, so a court card never arrives blank. */
export function preloadCourts() {
  return Object.values(COURTS).map((url) => {
    const image = new Image();
    image.src = url;
    void image.decode().catch(() => {});
    return image;
  });
}
/** Saved for offline play as well, since the setting can be switched on without a connection. */
export const fourColorCourts = Object.values(FOUR_COLOR_COURTS);
export function Face({ card }: { card: Card }) {
  const { rank, suit } = card;
  const fourColor = useContext(FourColor);
  const corner = (
    <g>
      <text
        x="11.5"
        // This serif's J hangs below the line.
        y={rank === 'J' ? 16.5 : 20}
        textAnchor="middle"
        className="card-rank"
        {...(rank === '10' ? { textLength: 17, lengthAdjust: 'spacingAndGlyphs' as const } : {})}
      >
        {rank}
      </text>
      <Pip suit={suit} x={11.5} y={30} size={12.5} />
    </g>
  );
  return (
    <div className={`card-face ${suit}`}>
      <svg viewBox="0 0 100 144" aria-hidden="true" focusable="false">
        {corner}
        <g transform="rotate(180 50 72)">{corner}</g>
        {rank === 'A' ? (
          <Pip suit={suit} x={50} y={72} size={suit === 'spades' ? 52 : 30} />
        ) : PIPS[rank] ? (
          PIPS[rank].map(([x, y]) => <Pip key={`${x}-${y}`} suit={suit} x={x} y={y} size={17} />)
        ) : (
          <g>
            <image href={courtUrl(card, fourColor)} x="21" y="16.2" width="58" height="111.6" />
            <rect className="court-frame" x="21" y="16.2" width="58" height="111.6" />
            <Pip suit={suit} x={28} y={24} size={10} />
            <Pip suit={suit} x={72} y={120} size={10} />
          </g>
        )}
      </svg>
    </div>
  );
}
