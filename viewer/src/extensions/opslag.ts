import { useCallback, useEffect, useRef, useState } from "react";
import { HostError, type UitbreidingsOpslag } from "../host/BimHost";
import { describe } from "../ui/format";

export type OpslagStaat = "laden" | "klaar" | "bewaren" | "fout";

const WACHT_MS = 700;

/**
 * The data of an extension for the open project, saved by itself shortly after each change. A change that someone
 * else saved in between is refused (`revisie_verouderd`); then the extension shows the error and offers to reload.
 */
export function useOpslag<T>(opslag: UitbreidingsOpslag | undefined, uitbreiding: string, lees: (waarde: unknown) => T) {
  const [gegevens, setGegevens] = useState<T | null>(null);
  const [staat, setStaat] = useState<OpslagStaat>("laden");
  const [fout, setFout] = useState<{ melding: string; verouderd: boolean } | null>(null);
  const revisie = useRef(0);
  const wachtend = useRef<T | null>(null);
  const timer = useRef<number | null>(null);
  const bezig = useRef<Promise<void>>(Promise.resolve());
  const leesRef = useRef(lees);
  leesRef.current = lees;

  const herlaad = useCallback(async () => {
    if (!opslag) return;
    setStaat("laden");
    try {
      const antwoord = await opslag.laad(uitbreiding);
      revisie.current = antwoord.revisie;
      setGegevens(leesRef.current(antwoord.gegevens));
      setFout(null);
      setStaat("klaar");
    } catch (e) {
      setFout({ melding: describe(e), verouderd: false });
      setStaat("fout");
    }
  }, [opslag, uitbreiding]);

  useEffect(() => {
    void herlaad();
  }, [herlaad]);

  const bewaar = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    const stuk = wachtend.current;
    wachtend.current = null;
    if (stuk === null || !opslag) return bezig.current;
    bezig.current = bezig.current.then(async () => {
      setStaat("bewaren");
      try {
        revisie.current = (await opslag.bewaar(uitbreiding, stuk, revisie.current)).revisie;
        setStaat("klaar");
      } catch (e) {
        const verouderd = e instanceof HostError && e.fout?.error_code === "revisie_verouderd";
        setFout({ melding: describe(e), verouderd });
        setStaat("fout");
      }
    });
    return bezig.current;
  }, [opslag, uitbreiding]);

  const wijzig = useCallback(
    (volgende: T) => {
      setGegevens(volgende);
      wachtend.current = volgende;
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void bewaar(), WACHT_MS);
    },
    [bewaar],
  );

  // What is still waiting goes out when the tab closes.
  useEffect(() => () => void bewaar(), [bewaar]);

  return { gegevens, wijzig, staat, fout, herlaad };
}
