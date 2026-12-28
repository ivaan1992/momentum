import type { ReactNode } from "react";

type LandscapeProps = {
  progress: number; // de 0 (escondida) a 1 (hasta arriba)
  children: ReactNode;
};

// Cada pino: posición, altura y dónde pisa
const pines = [
  [18, 34, 236],
  [36, 46, 238],
  [56, 30, 238],
  [226, 28, 236],
  [318, 34, 230],
  [338, 52, 230],
  [360, 40, 228],
  [380, 58, 230],
]
  .map(
    ([x, h, y]) =>
      `M${x - h * 0.24} ${y}L${x} ${y - h * 0.7}L${x + h * 0.24} ${y}Z` +
      `M${x - h * 0.17} ${y - h * 0.36}L${x} ${y - h}L${x + h * 0.17} ${y - h * 0.36}Z`,
  )
  .join("");

function Landscape({ progress, children }: LandscapeProps) {
  return (
    <header className="relative h-64 shrink-0 overflow-hidden bg-cielo">
      <svg
        viewBox="0 0 390 260"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        <g className="fill-estrellas">
          <circle cx="205" cy="26" r="1.5" />
          <circle cx="248" cy="86" r="1.5" />
          <circle cx="352" cy="28" r="2" />
          <circle cx="222" cy="132" r="1.5" />
          <circle cx="372" cy="112" r="1.5" />
        </g>
        <circle
          cx="302"
          cy="72"
          r="38"
          className="fill-astro transition-transform duration-700 motion-reduce:transition-none"
          style={{ transform: `translateY(${(1 - progress) * 112}px)` }}
        />
        <path
          d="M0 216L46 200L84 212L160 182L212 206L262 172L300 192L345 164L390 188V260H0Z"
          className="fill-montes"
        />
        <path
          d="M0 228C90 206 160 238 240 224S350 206 390 214V260H0Z"
          className="fill-bosque"
        />
        <path d={pines} className="fill-bosque" />
        <path
          d="M0 250C110 234 250 258 390 240V261H0Z"
          className="fill-fondo"
        />
      </svg>
      <div className="relative px-6 pt-9">{children}</div>
    </header>
  );
}

export default Landscape;
