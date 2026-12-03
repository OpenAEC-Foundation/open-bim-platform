import { cloneElement, useEffect, useId, useState, type ReactElement } from "react";

/** A decimal as the user types it: a comma or a point, nothing else. */
export function leesGetal(tekst: string): number | null {
  const schoon = tekst.trim().replace(",", ".");
  if (!/^-?\d+(\.\d*)?$/.test(schoon)) return null;
  const n = Number(schoon);
  return Number.isFinite(n) ? n : null;
}

/** A labelled field of the style book; the label names its one control (an input or a select). */
export function Veld({ label, children, smal }: { label: string; children: ReactElement<{ id?: string }>; smal?: boolean }) {
  const id = useId();
  return (
    <div className={`oa-field${smal ? " woningen__smal" : ""}`}>
      <label className="oa-label" htmlFor={id}>
        {label}
      </label>
      {cloneElement(children, { id })}
    </div>
  );
}

/**
 * A number field that keeps what is typed until it is a number: a half-typed "2," does not jump back. A value outside
 * `min` and `max` is shown as invalid and not passed on.
 */
export function Getal({
  label,
  waarde,
  onChange,
  min = -Infinity,
  max = Infinity,
  disabled,
  smal = true,
}: {
  label: string;
  waarde: number;
  onChange: (waarde: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  smal?: boolean;
}) {
  const [tekst, setTekst] = useState(String(waarde).replace(".", ","));
  // Follow changes from outside (a drag in the plan), not our own typing.
  useEffect(() => {
    setTekst((huidig) => (leesGetal(huidig) === waarde ? huidig : String(waarde).replace(".", ",")));
  }, [waarde]);
  const getal = leesGetal(tekst);
  const geldig = getal !== null && getal >= min && getal <= max;
  return (
    <Veld label={label} smal={smal}>
      <input
        className="oa-input"
        inputMode="decimal"
        value={tekst}
        disabled={disabled}
        aria-invalid={!geldig}
        onChange={(e) => {
          setTekst(e.target.value);
          const n = leesGetal(e.target.value);
          if (n !== null && n >= min && n <= max) onChange(n);
        }}
      />
    </Veld>
  );
}
