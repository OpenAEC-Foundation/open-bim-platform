import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { useTranslation } from "react-i18next";
import { massa } from "./massa";
import { gekozenOpties, hoeken, naarPlan, rond, typeVan, type Kavel, type Wijk } from "./wijk";

type Beeld = { cx: number; cy: number; schaal: number };
type Sleep =
  | { soort: "kavel"; id: string; startX: number; startY: number; x0: number; y0: number; bewogen: boolean }
  | { soort: "beeld"; startX: number; startY: number; cx0: number; cy0: number; bewogen: boolean };

const MIN_SCHAAL = 0.5;
const MAX_SCHAAL = 80;
const KLIK_PX = 4;

/** The view that shows all plots with some room around them. */
export function passendBeeld(wijk: Wijk, breedte: number, hoogte: number): Beeld {
  const punten = wijk.kavels.flatMap(hoeken);
  if (!punten.length || !breedte || !hoogte) return { cx: 0, cy: 10, schaal: 12 };
  const xs = punten.map((p) => p[0]);
  const ys = punten.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const schaal = Math.min(breedte / (maxX - minX + 16), hoogte / (maxY - minY + 16));
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, schaal: Math.min(MAX_SCHAAL, Math.max(MIN_SCHAAL, schaal)) };
}

/** A round number of metres for the scale bar that is about 120 px wide. */
function schaalstok(schaal: number): number {
  const doel = 120 / schaal;
  const macht = 10 ** Math.floor(Math.log10(doel));
  return [1, 2, 5, 10].map((f) => f * macht).reduce((beste, m) => (Math.abs(m - doel) < Math.abs(beste - doel) ? m : beste));
}

/**
 * The plan of the neighbourhood, seen from above with the north up: plots in the colour of their status, the footprint of
 * their house, the plot number. Drag a plot to move it, drag the ground to pan, scroll to zoom.
 */
export function Plattegrond({
  wijk,
  geselecteerd,
  gewaarschuwd,
  magWijzigen,
  passend,
  onSelecteer,
  onVerplaats,
}: {
  wijk: Wijk;
  geselecteerd: string | null;
  gewaarschuwd: Set<string>;
  magWijzigen: boolean;
  /** Changes when the view has to fit everything again. */
  passend: number;
  onSelecteer: (id: string | null) => void;
  onVerplaats: (id: string, x: number, y: number) => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<SVGSVGElement>(null);
  const [maat, setMaat] = useState({ b: 0, h: 0 });
  const [beeld, setBeeld] = useState<Beeld>({ cx: 0, cy: 10, schaal: 12 });
  const sleep = useRef<Sleep | null>(null);
  const gepast = useRef(-1);

  useLayoutEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const meet = () => setMaat({ b: svg.clientWidth, h: svg.clientHeight });
    meet();
    const waarnemer = new ResizeObserver(meet);
    waarnemer.observe(svg);
    return () => waarnemer.disconnect();
  }, []);

  // Fit once the size is known, and again when asked.
  useEffect(() => {
    if (!maat.b || gepast.current === passend) return;
    gepast.current = passend;
    setBeeld(passendBeeld(wijk, maat.b, maat.h));
  }, [maat, passend, wijk]);

  const naarScherm = (x: number, y: number): [number, number] => [maat.b / 2 + (x - beeld.cx) * beeld.schaal, maat.h / 2 - (y - beeld.cy) * beeld.schaal];

  const raster = useMemo(() => {
    const stap = beeld.schaal >= 6 ? 10 : beeld.schaal >= 1.5 ? 50 : 100;
    return { stap: stap * beeld.schaal, x: maat.b / 2 - beeld.cx * beeld.schaal, y: maat.h / 2 + beeld.cy * beeld.schaal };
  }, [beeld, maat]);

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const id = (e.target as Element).closest<SVGGElement>("[data-kavel]")?.dataset.kavel;
    const kavel = wijk.kavels.find((k) => k.id === id);
    sleep.current = kavel
      ? { soort: "kavel", id: kavel.id, startX: e.clientX, startY: e.clientY, x0: kavel.x, y0: kavel.y, bewogen: false }
      : { soort: "beeld", startX: e.clientX, startY: e.clientY, cx0: beeld.cx, cy0: beeld.cy, bewogen: false };
    if (kavel) onSelecteer(kavel.id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const s = sleep.current;
    if (!s) return;
    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;
    if (!s.bewogen && Math.hypot(dx, dy) <= KLIK_PX) return;
    s.bewogen = true;
    if (s.soort === "beeld") setBeeld((b) => ({ ...b, cx: s.cx0 - dx / b.schaal, cy: s.cy0 + dy / b.schaal }));
    else if (magWijzigen) {
      // Whole metres with Shift, otherwise decimetres.
      const stap = e.shiftKey ? 1 : 0.1;
      onVerplaats(s.id, rond(s.x0 + dx / beeld.schaal, stap), rond(s.y0 - dy / beeld.schaal, stap));
    }
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const s = sleep.current;
    sleep.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    // A click on the ground (no drag) clears the selection.
    if (s?.soort === "beeld" && !s.bewogen) onSelecteer(null);
  };
  const onWheel = (e: WheelEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    setBeeld((b) => {
      const schaal = Math.min(MAX_SCHAAL, Math.max(MIN_SCHAAL, b.schaal * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      // Keep the point under the cursor where it is.
      const x = b.cx + (px - maat.b / 2) / b.schaal;
      const y = b.cy - (py - maat.h / 2) / b.schaal;
      return { schaal, cx: x - (px - maat.b / 2) / schaal, cy: y + (py - maat.h / 2) / schaal };
    });
  };

  const stok = schaalstok(beeld.schaal);
  return (
    <svg
      ref={ref}
      className="plattegrond"
      role="img"
      aria-label={t("woningen.plattegrond")}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onWheel={onWheel}
    >
      <defs>
        <pattern id="plattegrond-raster" width={raster.stap} height={raster.stap} patternUnits="userSpaceOnUse" x={raster.x} y={raster.y}>
          <path d={`M ${raster.stap} 0 L 0 0 0 ${raster.stap}`} className="plattegrond__raster" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#plattegrond-raster)" />
      {wijk.kavels.map((kavel) => (
        <KavelVorm
          key={kavel.id}
          wijk={wijk}
          kavel={kavel}
          plek={naarScherm(kavel.x, kavel.y)}
          midden={naarScherm(...naarPlan(kavel, 0, kavel.diepte - Math.min(4, kavel.diepte / 3)))}
          schaal={beeld.schaal}
          geselecteerd={kavel.id === geselecteerd}
          waarschuwing={gewaarschuwd.has(kavel.id)}
        />
      ))}
      {wijk.kavels.length === 0 && (
        <text x="50%" y="50%" textAnchor="middle" className="plattegrond__leeg">
          {t("woningen.plattegrond_leeg")}
        </text>
      )}
      <g transform={`translate(${maat.b - 24 - stok * beeld.schaal} ${maat.h - 20})`} className="plattegrond__stok">
        <path d={`M 0 -5 V 0 H ${stok * beeld.schaal} V -5`} />
        <text x={(stok * beeld.schaal) / 2} y={-8} textAnchor="middle">{`${stok} m`}</text>
      </g>
      <g transform={`translate(${maat.b - 34} 40)`} className="plattegrond__noord">
        <path d="M 0 -18 L 7 8 L 0 3 L -7 8 Z" />
        <text y={24} textAnchor="middle">
          N
        </text>
      </g>
    </svg>
  );
}

function KavelVorm({
  wijk,
  kavel,
  plek,
  midden,
  schaal,
  geselecteerd,
  waarschuwing,
}: {
  wijk: Wijk;
  kavel: Kavel;
  plek: [number, number];
  midden: [number, number];
  schaal: number;
  geselecteerd: boolean;
  waarschuwing: boolean;
}) {
  const type = typeVan(wijk, kavel);
  // Plot coordinates (u to the right, v into the plot) to the screen: turned with the plot, y pointing up.
  const transform = `translate(${plek[0]} ${plek[1]}) rotate(${-kavel.rotatie}) scale(${schaal} ${-schaal})`;
  const volumes = type ? massa(type, gekozenOpties(wijk, kavel)).filter((v) => v.rol !== "dak" && v.rol !== "dakkapel" && v.rol !== "paneel") : [];
  return (
    <g data-kavel={kavel.id} data-status={kavel.status} className="plattegrond__kavel" aria-selected={geselecteerd} data-waarschuwing={waarschuwing || undefined}>
      <g transform={transform}>
        <rect className="plattegrond__grond" x={-kavel.breedte / 2} y={0} width={kavel.breedte} height={kavel.diepte} />
        {volumes.map((v, i) => (
          <rect key={i} className="plattegrond__woning" x={v.u} y={v.v} width={v.b} height={v.d} style={v.rol === "gevel" || v.rol === "uitbouw" ? { fill: type?.kleur } : undefined} data-rol={v.rol} />
        ))}
      </g>
      {schaal * kavel.breedte > 18 && (
        <text className="plattegrond__nummer" x={midden[0]} y={midden[1]} textAnchor="middle" dominantBaseline="central">
          {kavel.nummer}
        </text>
      )}
    </g>
  );
}
