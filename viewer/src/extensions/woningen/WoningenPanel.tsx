import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { HostError } from "../../host/BimHost";
import { describe } from "../../ui/format";
import type { ExtensionProps } from "../index";
import { KavelDetail } from "./KavelDetail";
import { Plattegrond } from "./Plattegrond";
import { bouwScene, ruimOp, type Palet } from "./scene";
import { TypeDetail } from "./TypeDetail";
import { Getal, Veld } from "./velden";
import "./woningen.css";
import {
  MAX_KAVELS,
  MAX_TYPES,
  euro,
  leesWijk,
  legeWijk,
  nieuwType,
  nieuweKavel,
  prijsVan,
  rij,
  totalen,
  typeVan,
  vrijePlek,
  waarschuwingen,
  zonderType,
  type Kavel,
  type Wijk,
  type Woningtype,
} from "./wijk";

type Beeld = "plattegrond" | "3d";
type Lijst = "kavels" | "types";
type Rij = { type: string; aantal: number; aaneen: boolean; rotatie: number };

function token(naam: string, terugval: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(naam).trim() || terugval;
}

/** The colours of the 3D view, from the design tokens of the page at the moment of drawing. */
function palet(): Palet {
  return {
    status: {
      vrij: token("--color-semantic-success", "#3f9d5a"),
      optie: token("--color-semantic-warning", "#d98a1f"),
      verkocht: token("--color-semantic-error", "#c8493a"),
    },
    geselecteerd: token("--theme-accent", "#d97706"),
    dak: "#5b5f66",
    bijgebouw: "#b7b2a8",
    paneel: "#1f3554",
  };
}

/** The tab of the housing extension: the neighbourhood with its totals, the plots, and the catalogue of house types. */
export function WoningenPanel({ host, modellen, overlay, hoofd, modelAan }: ExtensionProps) {
  const { t, i18n } = useTranslation();
  const opslag = host.woningen;
  const [wijk, setWijk] = useState<Wijk | null>(null);
  const [revisie, setRevisie] = useState(0);
  const [magWijzigen, setMagWijzigen] = useState(false);
  const [gewijzigd, setGewijzigd] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [verouderd, setVerouderd] = useState(false);
  const [beeld, setBeeld] = useState<Beeld>("plattegrond");
  const [lijst, setLijst] = useState<Lijst>("kavels");
  const [kavelId, setKavelId] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [rijVorm, setRijVorm] = useState<Rij | null>(null);
  const [passend, setPassend] = useState(0);
  const sceneRef = useRef<ReturnType<typeof bouwScene> | null>(null);

  const laad = useCallback(async () => {
    if (!opslag) return;
    setBezig(true);
    try {
      const doc = await opslag.laad();
      setWijk(doc.wijk ? leesWijk(doc.wijk) : legeWijk());
      setRevisie(doc.revisie);
      setMagWijzigen(doc.mag_wijzigen);
      setGewijzigd(false);
      setVerouderd(false);
      setFout(null);
      setPassend((n) => n + 1);
    } catch (e) {
      setFout(describe(e));
    } finally {
      setBezig(false);
    }
  }, [opslag]);

  useEffect(() => {
    void laad();
  }, [laad]);

  const bewaar = async () => {
    if (!opslag || !wijk) return;
    setBezig(true);
    try {
      const doc = await opslag.bewaar(wijk, revisie);
      setRevisie(doc.revisie);
      setGewijzigd(false);
      setFout(null);
    } catch (e) {
      if (e instanceof HostError && e.fout?.error_code === "revisie_verouderd") setVerouderd(true);
      else setFout(describe(e));
    } finally {
      setBezig(false);
    }
  };

  const wijzig = (volgende: (wijk: Wijk) => Wijk) => {
    setWijk((huidig) => (huidig ? volgende(huidig) : huidig));
    setGewijzigd(true);
  };
  const wijzigKavel = (id: string, wijziging: Partial<Kavel>) =>
    wijzig((w) => ({ ...w, kavels: w.kavels.map((k) => (k.id === id ? { ...k, ...wijziging } : k)) }));
  const wijzigType = (id: string, wijziging: Partial<Woningtype>) =>
    wijzig((w) => ({ ...w, types: w.types.map((ty) => (ty.id === id ? { ...ty, ...wijziging } : ty)) }));

  const meldingen = useMemo(() => (wijk ? waarschuwingen(wijk) : []), [wijk]);
  const gewaarschuwd = useMemo(() => new Set(meldingen.map((m) => m.kavel)), [meldingen]);
  const som = useMemo(() => (wijk ? totalen(wijk) : null), [wijk]);

  // The 3D view: the massing of the neighbourhood as an overlay of the engine, rebuilt on every change.
  useEffect(() => {
    if (beeld !== "3d" || !wijk) return;
    const scene = bouwScene(wijk, kavelId, palet());
    overlay.toon(scene);
    if (sceneRef.current) ruimOp(sceneRef.current);
    sceneRef.current = scene;
  }, [beeld, wijk, kavelId, overlay]);
  useEffect(() => {
    if (beeld !== "3d") return;
    overlay.opKlik((id) => {
      setKavelId(id);
      if (id) setLijst("kavels");
    });
    return () => {
      overlay.opKlik(null);
      overlay.toon(null);
      if (sceneRef.current) ruimOp(sceneRef.current);
      sceneRef.current = null;
    };
  }, [beeld, overlay]);
  // Fit on entering the 3D view and when asked, not on every change of the neighbourhood.
  useEffect(() => {
    if (beeld === "3d") overlay.passend();
  }, [beeld, passend, overlay]);

  if (!opslag) return null;
  if (!wijk || !som) return <p className={fout ? "viewer__error" : "viewer__hint"}>{fout ?? t("woningen.laden")}</p>;

  const kavel = wijk.kavels.find((k) => k.id === kavelId) ?? null;
  const type = wijk.types.find((ty) => ty.id === typeId) ?? null;
  const selecteer = (id: string | null) => {
    setKavelId(id);
    if (id) setLijst("kavels");
  };
  const kavelErbij = () => {
    const nieuw = nieuweKavel(wijk, vrijePlek(wijk));
    wijzig((w) => ({ ...w, kavels: [...w.kavels, { ...nieuw, x: nieuw.x + nieuw.breedte / 2 }] }));
    setKavelId(nieuw.id);
    setPassend((n) => n + 1);
  };
  const rijErbij = () => {
    const ty = wijk.types.find((x) => x.id === rijVorm?.type);
    if (!rijVorm || !ty) return;
    const aantal = Math.min(rijVorm.aantal, MAX_KAVELS - wijk.kavels.length);
    const nieuw = rij(wijk, ty, aantal, { ...vrijePlek(wijk), rotatie: rijVorm.rotatie }, rijVorm.aaneen);
    wijzig((w) => ({ ...w, kavels: [...w.kavels, ...nieuw] }));
    setRijVorm(null);
    setPassend((n) => n + 1);
  };
  const typeErbij = () => {
    const nieuw = nieuwType(wijk);
    wijzig((w) => ({ ...w, types: [...w.types, nieuw] }));
    setTypeId(nieuw.id);
  };
  const modelVan = (ty: Woningtype | null) => modellen.find((m) => m.bron.sleutel === ty?.model && m.status === "klaar");

  const vol = wijk.kavels.length >= MAX_KAVELS;
  return (
    <div className="woningen">
      {hoofd &&
        beeld === "plattegrond" &&
        createPortal(
          <Plattegrond
            wijk={wijk}
            geselecteerd={kavelId}
            gewaarschuwd={gewaarschuwd}
            magWijzigen={magWijzigen}
            passend={passend}
            onSelecteer={selecteer}
            onVerplaats={(id, x, y) => wijzigKavel(id, { x, y })}
          />,
          hoofd,
        )}

      <div className="woningen__kop">
        <Veld label={t("woningen.wijk")}>
          <input
            className="oa-input"
            value={wijk.naam}
            placeholder={t("woningen.wijk_naam")}
            disabled={!magWijzigen}
            maxLength={140}
            onChange={(e) => wijzig((w) => ({ ...w, naam: e.target.value }))}
          />
        </Veld>
        <div className="woningen__balk">
          <div className="woningen__wissel" role="group" aria-label={t("woningen.beeld")}>
            {(["plattegrond", "3d"] as Beeld[]).map((b) => (
              <button key={b} type="button" className={`oa-btn oa-btn--sm ${beeld === b ? "oa-btn--secondary" : "oa-btn--ghost"}`} aria-pressed={beeld === b} onClick={() => setBeeld(b)}>
                {t(`woningen.beeld_${b}`)}
              </button>
            ))}
            <button type="button" className="oa-btn oa-btn--ghost oa-btn--sm" onClick={() => setPassend((n) => n + 1)}>
              {t("passend")}
            </button>
          </div>
          {magWijzigen && (
            <button type="button" className="oa-btn oa-btn--primary oa-btn--sm" disabled={!gewijzigd || bezig || verouderd} onClick={() => void bewaar()}>
              {gewijzigd ? t("woningen.opslaan") : t("woningen.opgeslagen")}
            </button>
          )}
        </div>
        {!magWijzigen && <p className="woningen__maat">{t("woningen.alleen_lezen")}</p>}
        {fout && <p className="viewer__error">{fout}</p>}
        {verouderd && (
          <p className="issue__waarschuwing">
            {t("woningen.verouderd")}{" "}
            <button type="button" className="oa-btn oa-btn--ghost oa-btn--sm" onClick={() => void laad()}>
              {t("woningen.opnieuw_laden")}
            </button>
          </p>
        )}
      </div>

      <dl className="woningen__cijfers">
        <div>
          <dt>{t("woningen.woningen")}</dt>
          <dd>{t("woningen.van_kavels", { woningen: som.woningen, kavels: som.kavels })}</dd>
        </div>
        <div>
          <dt>{t("woningen.totaal")}</dt>
          <dd>{euro(som.som, i18n.language)}</dd>
        </div>
        <div>
          <dt>{t("woningen.status.verkocht")}</dt>
          <dd>{`${som.perStatus.verkocht} · ${euro(som.verkocht, i18n.language)}`}</dd>
        </div>
        <div>
          <dt>{t("woningen.status.optie")}</dt>
          <dd>{som.perStatus.optie}</dd>
        </div>
        <div>
          <dt>{t("woningen.status.vrij")}</dt>
          <dd>{som.perStatus.vrij}</dd>
        </div>
      </dl>

      <div className="tabs" role="tablist" aria-label={t("woningen.lijsten")}>
        {(["kavels", "types"] as Lijst[]).map((l) => (
          <button key={l} type="button" role="tab" className="tabs__tab" aria-selected={lijst === l} onClick={() => setLijst(l)}>
            {t(`woningen.lijst_${l}`, { aantal: l === "kavels" ? wijk.kavels.length : wijk.types.length })}
          </button>
        ))}
      </div>

      {lijst === "kavels" && kavel && (
        <KavelDetail
          wijk={wijk}
          kavel={kavel}
          waarschuwingen={meldingen.filter((m) => m.kavel === kavel.id)}
          magWijzigen={magWijzigen}
          onWijzig={(wijziging) => wijzigKavel(kavel.id, wijziging)}
          onVerwijder={() => {
            wijzig((w) => ({ ...w, kavels: w.kavels.filter((k) => k.id !== kavel.id) }));
            setKavelId(null);
          }}
          onTerug={() => setKavelId(null)}
          onToonModel={modelVan(typeVan(wijk, kavel)) ? () => modelAan(typeVan(wijk, kavel)?.model ?? "") : undefined}
        />
      )}

      {lijst === "kavels" && !kavel && (
        <div className="woningen__lijst">
          {magWijzigen && (
            <div className="woningen__acties">
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" disabled={vol} onClick={kavelErbij}>
                {t("woningen.kavel_toevoegen")}
              </button>
              <button
                type="button"
                className="oa-btn oa-btn--secondary oa-btn--sm"
                disabled={vol || wijk.types.length === 0}
                aria-expanded={rijVorm !== null}
                onClick={() => setRijVorm(rijVorm ? null : { type: wijk.types[0].id, aantal: 6, aaneen: true, rotatie: 0 })}
              >
                {t("woningen.rij_toevoegen")}
              </button>
            </div>
          )}
          {rijVorm && (
            <div className="woningen__rijvorm">
              <Veld label={t("woningen.woningtype")}>
                <select className="oa-input" value={rijVorm.type} onChange={(e) => setRijVorm({ ...rijVorm, type: e.target.value })}>
                  {wijk.types.map((ty) => (
                    <option key={ty.id} value={ty.id}>
                      {ty.naam || t("woningen.naamloos")}
                    </option>
                  ))}
                </select>
              </Veld>
              <div className="woningen__rij">
                <Getal label={t("woningen.aantal")} waarde={rijVorm.aantal} min={1} max={100} onChange={(n) => setRijVorm({ ...rijVorm, aantal: Math.round(n) })} />
                <Getal label={t("woningen.rotatie")} waarde={rijVorm.rotatie} min={-360} max={360} onChange={(rotatie) => setRijVorm({ ...rijVorm, rotatie })} />
              </div>
              <label className="woningen__optie">
                <input type="checkbox" checked={rijVorm.aaneen} onChange={(e) => setRijVorm({ ...rijVorm, aaneen: e.target.checked })} />
                <span>{t("woningen.aaneen")}</span>
              </label>
              <button type="button" className="oa-btn oa-btn--primary oa-btn--sm woningen__los" onClick={rijErbij}>
                {t("woningen.rij_plaatsen")}
              </button>
            </div>
          )}
          {wijk.kavels.length === 0 && <p className="viewer__hint">{t("woningen.geen_kavels")}</p>}
          <ul className="woningen__items">
            {wijk.kavels.map((k) => {
              const ty = typeVan(wijk, k);
              return (
                <li key={k.id}>
                  <button type="button" className="woningen__item" onClick={() => setKavelId(k.id)}>
                    <span className="woningen__nummer" data-status={k.status}>
                      {k.nummer}
                    </span>
                    <span className="woningen__naam">
                      {ty ? ty.naam || t("woningen.naamloos") : t("woningen.geen_type")}
                      {k.opties.length > 0 && <small>{t("woningen.aantal_opties", { count: k.opties.length })}</small>}
                    </span>
                    {gewaarschuwd.has(k.id) && <span className="oa-badge oa-badge--warning">!</span>}
                    <span className="woningen__prijs">{ty ? euro(prijsVan(wijk, k), i18n.language) : ""}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {lijst === "types" && type && (
        <TypeDetail
          type={type}
          gebruikt={wijk.kavels.filter((k) => k.type === type.id).length}
          modellen={modellen}
          magWijzigen={magWijzigen}
          onWijzig={(wijziging) => wijzigType(type.id, wijziging)}
          onVerwijder={() => {
            wijzig((w) => zonderType(w, type.id));
            setTypeId(null);
          }}
          onTerug={() => setTypeId(null)}
        />
      )}

      {lijst === "types" && !type && (
        <div className="woningen__lijst">
          {magWijzigen && (
            <div className="woningen__acties">
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" disabled={wijk.types.length >= MAX_TYPES} onClick={typeErbij}>
                {t("woningen.type_toevoegen")}
              </button>
            </div>
          )}
          {wijk.types.length === 0 && <p className="viewer__hint">{t("woningen.geen_types")}</p>}
          <ul className="woningen__items">
            {wijk.types.map((ty) => {
              const rijTotaal = som.perType.find((p) => p.type.id === ty.id);
              return (
                <li key={ty.id}>
                  <button type="button" className="woningen__item" onClick={() => setTypeId(ty.id)}>
                    <span className="woningen__staal" style={{ background: ty.kleur }} />
                    <span className="woningen__naam">
                      {ty.naam || t("woningen.naamloos")}
                      <small>{t("woningen.type_regel", { breedte: ty.breedte, diepte: ty.diepte, opties: ty.opties.length, aantal: rijTotaal?.aantal ?? 0 })}</small>
                    </span>
                    <span className="woningen__prijs">{euro(ty.prijs, i18n.language)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
