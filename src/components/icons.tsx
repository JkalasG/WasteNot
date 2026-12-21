import type { SVGProps } from "react";

/** Stroke icons of the app: one 24-pixel grid, drawn with the text colour. */
const paths = {
  home: "m3 11 9-7 9 7M5 10v10h14V10",
  store: "M4 9 5.5 4h13L20 9a3 3 0 0 1-6 0 3 3 0 0 1-4 0 3 3 0 0 1-6 0zM5 12v8h14v-8",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM19 14h2M14 20h3M20 18v3",
  chart: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  user: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21c1-4 4-6 8-6s7 2 8 6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
  login: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  pin: "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z",
  clock: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3 2",
  check: "m5 12.5 4.5 4.5L19 7.5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  leaf: "M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19c3-5 6-8 10-10",
  cam: "M4 8h3l2-3h6l2 3h3v11H4zM12 9.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z",
  heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}

/** The WasteNot mark (leaf and loop). `accent` is the colour of the arrows. */
export function Logo({ accent = "#2ECC71", ...props }: { accent?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...props}>
      <path
        fill="currentColor"
        d="M52 14.5C57 26.5 56.5 44 46.5 55.5 39.5 63.5 31.5 66.2 26.2 66.8 24.3 74.5 26.8 84 36.2 93 24.5 87.5 19.2 78 20.5 65.5 21.8 53 29 42.5 40.5 33.8 29.5 40 21.5 49.5 16 64.8 10.2 54.5 11.2 40.5 20.8 31.2 29.5 23.2 42.5 22.8 52 14.5Z"
      />
      <path
        fill={accent}
        d="M59.2 25.5C66.2 27 72 30.2 76.4 34.3L81.8 29.2 84.8 50.2 64.2 45.6 69.7 40.5C66.5 37.8 63 36 59.2 34.8Z"
      />
      <path
        fill={accent}
        d="M78.5 57H87.6C88.6 76.5 73.5 95.2 52 95.5 42.5 95.6 34.5 88.8 31.4 78.8 38.5 85 46.2 87.2 53 86.8 68.5 86.2 79.2 73.5 78.5 57Z"
      />
    </svg>
  );
}
