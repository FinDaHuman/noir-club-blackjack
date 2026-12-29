/** Card text such as "10♥ 2♠", with red suits in red and never as colour emoji. */
export function SuitText({ children }: { children: string }) {
  return children.split(/([♠♥♦♣])/).map((part, i) =>
    /[♠♥♦♣]/.test(part) ? (
      <span key={i} className={/[♥♦]/.test(part) ? 'suit red-suit' : 'suit'}>
        {`${part}\uFE0E`}
      </span>
    ) : (
      part
    ),
  );
}
