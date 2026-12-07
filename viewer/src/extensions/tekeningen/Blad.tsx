import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { useTranslation } from "react-i18next";
import { raakt } from "./issues";
import type { Punt } from "./koppeling";
import type { Vel } from "./vel";

const KLIK_PX = 4;
/** A click this close to an issue marker (pixels) opens the issue. */
const RAAK_PX = 12;

export type Merk = {
  id: string;
  punt: Punt;
  soort: "kalibratie" | "element" | "asset" | "issue" | "nieuw";
  label?: string;
  /** The marker the panel shows in detail. */
  gekozen?: boolean;
};

type Props = {
  vel: Vel;
  /** Called with the rendered sheet, for the plane in 3D. */
  opGerenderd?(beeld: HTMLCanvasElement): void;
  camera: { punt: Punt; richting: Punt | null } | null;
  merken: Merk[];
  /** A click (no drag) on the sheet, in sheet coordinates. */
  opKlik(punt: Punt): void;
  /** A click on an issue marker, instead of `opKlik`. */
  opMerk?(id: string): void;
  cursor: "kruis" | "standaard";
};

type Zicht = { x: number; y: number; zoom: number };

/** One sheet (a page of a PDF or a plan from the model) with pan and zoom, and an SVG on top for the markers. */
export function Blad({ vel, opGerenderd, camera, merken, opKlik, opMerk, cursor }: Props) {
  const { t } = useTranslation();
  const vak = useRef<HTMLDivElement>(null);
  const doek = useRef<HTMLCanvasElement>(null);
  const [zicht, setZicht] = useState<Zicht | null>(null);
  const sleep = useRef<{ x: number; y: number; zicht: Zicht; bewogen: boolean } | null>(null);
  const { breedte, hoogte } = vel;
  const opGerenderdRef = useRef(opGerenderd);
  opGerenderdRef.current = opGerenderd;

  useEffect(() => {
    const canvas = doek.current;
    if (!canvas) return;
    let weg = false;
    const taak = vel.teken(canvas);
    taak.klaar.then(
      () => !weg && opGerenderdRef.current?.(canvas),
      () => undefined,
    );
    return () => {
      weg = true;
      taak.stop();
    };
  }, [vel]);

  const passend = () => setZicht(pasIn(vak.current, breedte, hoogte));

  // A new page starts fitted, as soon as its area has a size (it may still be laying out).
  useEffect(() => {
    const el = vak.current;
    if (!el) return;
    setZicht(pasIn(el, breedte, hoogte));
    const waarnemer = new ResizeObserver(() => setZicht((z) => z ?? pasIn(el, breedte, hoogte)));
    waarnemer.observe(el);
    return () => waarnemer.disconnect();
  }, [breedte, hoogte]);

  const naarBlad = (clientX: number, clientY: number, z: Zicht): Punt => {
    const rect = vak.current!.getBoundingClientRect();
    return [(clientX - rect.left - z.x) / z.zoom, (clientY - rect.top - z.y) / z.zoom];
  };

  const onWheel = (e: WheelEvent) => {
    if (!zicht) return;
    const factor = Math.exp(-e.deltaY * 0.0015);
    const zoom = Math.min(Math.max(zicht.zoom * factor, 0.05), 40);
    const [u, v] = naarBlad(e.clientX, e.clientY, zicht);
    const rect = vak.current!.getBoundingClientRect();
    setZicht({ zoom, x: e.clientX - rect.left - u * zoom, y: e.clientY - rect.top - v * zoom });
  };

  const onDown = (e: PointerEvent) => {
    if (!zicht) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    sleep.current = { x: e.clientX, y: e.clientY, zicht, bewogen: false };
  };
  const onMove = (e: PointerEvent) => {
    const s = sleep.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.bewogen && Math.hypot(dx, dy) < KLIK_PX) return;
    s.bewogen = true;
    setZicht({ ...s.zicht, x: s.zicht.x + dx, y: s.zicht.y + dy });
  };
  const onUp = (e: PointerEvent) => {
    const s = sleep.current;
    sleep.current = null;
    if (!s || s.bewogen || !zicht) return;
    const punt = naarBlad(e.clientX, e.clientY, zicht);
    const issue = opMerk ? raakt(merken.filter((m) => m.soort === "issue"), punt, RAAK_PX / zicht.zoom) : null;
    if (issue) opMerk?.(issue.id);
    else opKlik(punt);
  };

  const z = zicht?.zoom ?? 1;
  const r = 7 / z;
  return (
    <div
      ref={vak}
      className={`blad blad--${cursor}`}
      onWheel={onWheel}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      role="application"
      aria-label={t("tekeningen.blad")}
    >
      <div
        className="blad__vel"
        style={{
          width: breedte,
          height: hoogte,
          transform: zicht ? `translate(${zicht.x}px, ${zicht.y}px) scale(${zicht.zoom})` : undefined,
          visibility: zicht ? "visible" : "hidden",
        }}
      >
        <canvas ref={doek} className="blad__doek" style={{ width: breedte, height: hoogte }} />
        <svg className="blad__laag" viewBox={`0 0 ${breedte} ${hoogte}`} width={breedte} height={hoogte}>
          {merken.map((m) =>
            m.soort === "kalibratie" ? (
              <g key={m.id} className="blad__kalibratie" transform={`translate(${m.punt[0]} ${m.punt[1]})`}>
                <circle r={r * 1.4} strokeWidth={2 / z} />
                <line x1={-r * 2} x2={r * 2} strokeWidth={1.5 / z} />
                <line y1={-r * 2} y2={r * 2} strokeWidth={1.5 / z} />
                <text x={r * 1.8} y={-r * 1.8} fontSize={13 / z}>
                  {m.label}
                </text>
              </g>
            ) : m.soort === "issue" || m.soort === "nieuw" ? (
              // A pin: its point is where the issue lies.
              <g
                key={m.id}
                className={`blad__punaise blad__punaise--${m.soort}${m.gekozen ? " blad__punaise--gekozen" : ""}`}
                transform={`translate(${m.punt[0]} ${m.punt[1]})`}
              >
                <path d={`M0 0 L${-r * 0.9} ${-r * 1.9} A${r} ${r} 0 1 1 ${r * 0.9} ${-r * 1.9} Z`} strokeWidth={1.5 / z} />
                <circle cy={-r * 2.3} r={r * 0.38} />
                {m.label && (
                  <text x={r * 1.4} y={-r * 1.9} fontSize={12 / z}>
                    {m.label}
                  </text>
                )}
              </g>
            ) : (
              <g key={m.id} className={`blad__merk blad__merk--${m.soort}`} transform={`translate(${m.punt[0]} ${m.punt[1]})`}>
                <rect x={-r} y={-r} width={r * 2} height={r * 2} transform="rotate(45)" strokeWidth={2 / z} />
                {m.label && (
                  <text x={r * 1.6} y={r * 0.5} fontSize={12 / z}>
                    {m.label}
                  </text>
                )}
              </g>
            ),
          )}
          {camera && (
            <g className="blad__camera" transform={`translate(${camera.punt[0]} ${camera.punt[1]})`}>
              {camera.richting && (
                <path
                  d={kegel(camera.richting, 45 / z)}
                  strokeWidth={1 / z}
                />
              )}
              <circle r={r} strokeWidth={2.5 / z} />
            </g>
          )}
        </svg>
      </div>
      <div className="blad__knoppen">
        <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={passend} onPointerDown={(e) => e.stopPropagation()}>
          {t("tekeningen.passend")}
        </button>
      </div>
    </div>
  );
}

function pasIn(el: HTMLElement | null, breedte: number, hoogte: number): Zicht | null {
  if (!el || !el.clientWidth || !el.clientHeight) return null;
  const zoom = Math.min(el.clientWidth / breedte, el.clientHeight / hoogte) * 0.95;
  return { zoom, x: (el.clientWidth - breedte * zoom) / 2, y: (el.clientHeight - hoogte * zoom) / 2 };
}

/** A view cone of 60 degrees in the direction the camera looks. */
function kegel([dx, dy]: Punt, lengte: number): string {
  const hoek = Math.PI / 6;
  const draai = (a: number): Punt => [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  const [a, b] = [draai(-hoek), draai(hoek)];
  return `M0 0 L${a[0] * lengte} ${a[1] * lengte} A${lengte} ${lengte} 0 0 1 ${b[0] * lengte} ${b[1] * lengte} Z`;
}
