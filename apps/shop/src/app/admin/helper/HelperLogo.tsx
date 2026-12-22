// The helper's face: a little round speech bubble with two eyes, a smile and a spark. Drawn here, tokens only, so it
// follows the day and night looks. `face` picks between the three drawings shown to Julian.
export type HelperFace = "bubble" | "book" | "drop";

export function HelperLogo({ size = 40, face = "bubble" }: { size?: number; face?: HelperFace }) {
  return (
    <svg className="hp-logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {face === "bubble" && <path className="hp-logo-body" d="M32 9c15 0 26 9.5 26 23S47 55 32 55c-3.500 0-6.800-.5-9.800-1.500L9 59l3.800-11.500C8.500 43.400 6 38 6 32 6 18.500 17 9 32 9Z" />}
      {face === "book" && <path className="hp-logo-body" d="M8 14c9-4 17-3 24 3 7-6 15-7 24-3 1.500.7 2 1.700 2 3v31c0 2-2 3.200-4 2.500-7-2.300-14-1.300-20 3.500-1.200 1-2.800 1-4 0-6-4.800-13-5.800-20-3.500-2 .7-4-.5-4-2.500V17c0-1.300.5-2.300 2-3Z" />}
      {face === "drop" && <path className="hp-logo-body" d="M32 6c3 8 24 17 24 33 0 12-10.700 20-24 20S8 51 8 39C8 23 29 14 32 6Z" />}
      <g className="hp-logo-eyes"><ellipse cx="23.5" cy="31" rx="3.6" ry="4.8" /><ellipse cx="40.5" cy="31" rx="3.6" ry="4.8" /></g>
      <path className="hp-logo-smile" d="M26.5 40.5c3 3.600 8 3.600 11 0" />
      <g className="hp-logo-cheeks"><ellipse cx="16.500" cy="39" rx="3.600" ry="2.400" /><ellipse cx="47.500" cy="39" rx="3.600" ry="2.400" /></g>
      <path className="hp-logo-spark" d="M52 1c1.200 6 3 7.800 9 9-6 1.200-7.800 3-9 9-1.200-6-3-7.800-9-9 6-1.200 7.800-3 9-9Z" />
    </svg>
  );
}
