import type { ReactNode } from "react";

/** A table that scrolls sideways inside its card: the report has wide ones and the screen is a phone. */
export function DataTable({
  caption,
  head,
  rows,
}: {
  caption?: string;
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="card !p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left text-xs">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="bg-forest/5 text-forest">
              {head.map((label, index) => (
                <th
                  key={label}
                  scope="col"
                  className={`px-3 py-2.5 font-extrabold ${index > 0 ? "text-right" : ""}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-forest/10">
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) =>
                  c === 0 ? (
                    <th
                      key={c}
                      scope="row"
                      className="px-3 py-2 font-bold whitespace-nowrap"
                    >
                      {cell}
                    </th>
                  ) : (
                    <td key={c} className="px-3 py-2 text-right tabular-nums">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
