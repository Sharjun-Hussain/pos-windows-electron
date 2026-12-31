export const CONTACT = { text: "+94 78 570 6441", href: "tel:+94785706441" };

/** How a part of the page comes in. */
export const ENTER =
  "animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 ease-out motion-reduce:animate-none";

export const rs = (amount) =>
  `Rs ${Number(amount || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

const PER = {
  Monthly: "a month",
  "6 Months": "for 6 months",
  Yearly: "a year",
};
export const perOf = (cycle) => PER[cycle] || "";

export const countOf = (n, word) =>
  `${n} ${n === 1 ? word : word === "branch" ? "branches" : `${word}s`}`;

/** The lines that add up to a price. Used for the bill and for a new choice. */
export function PriceLines({ lines, discount, total, cycle, onRequest }) {
  return (
    <dl className="text-sm">
      {lines.map((line) => (
        <div
          key={`${line.type}-${line.name}`}
          className="flex justify-between gap-4 py-1.5"
        >
          <dt className="min-w-0">
            {line.name}
            {line.quantity > 1 && ` x ${line.quantity}`}
          </dt>
          <dd className="shrink-0 tabular-nums">
            {line.included
              ? "Included"
              : onRequest && line.type === "plan"
                ? "To be agreed"
                : rs(line.amount)}
          </dd>
        </div>
      ))}
      {discount > 0 && (
        <div className="flex justify-between gap-4 py-1.5 text-emerald-700 dark:text-emerald-400">
          <dt>Discount</dt>
          <dd className="tabular-nums">- {rs(discount)}</dd>
        </div>
      )}
      <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-border pt-3 font-semibold">
        <dt>Total {perOf(cycle)}</dt>
        <dd className="text-lg tabular-nums">
          {onRequest ? "We'll call you with a price" : rs(total)}
        </dd>
      </div>
    </dl>
  );
}
