import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DocumentInfo, ElementProperties, ModelSource } from "../../host/BimHost";
import { describe } from "../../ui/format";
import type { Element, ExtensionProps } from "../index";
import { useOpslag } from "../opslag";
import { verdiepingNamen } from "../verdiepingen";
import { AssetDetail } from "./AssetDetail";
import {
  MAX_ASSETS,
  STATEN,
  assetUitElement,
  leesRegister,
  naarCsv,
  nieuweElementen,
  staat,
  vandaag,
  volgendOnderhoud,
  type Asset,
  type Register,
  type Staat,
} from "./register";
import "./assets.css";

/** At most this many GlobalIds per call for properties (the kern takes 1000). */
const EIGENSCHAPPEN_PER_KEER = 500;

function token(naam: string, terugval: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(naam).trim() || terugval;
}

/** The colour per state in the 3D view, from the design tokens at the moment of colouring. */
function kleuren(): Record<Staat, string> {
  return {
    storing: token("--color-semantic-error", "#c8493a"),
    achterstallig: token("--color-semantic-warning", "#d98a1f"),
    binnenkort: "#e6c229",
    in_orde: token("--color-semantic-success", "#3f9d5a"),
    onbekend: token("--color-semantic-info", "#3a7bd5"),
    buiten_bedrijf: "#7b7f86",
  };
}

const zelfde = (a: Element | null, b: Element | null) => Boolean(a && b && a.bestand === b.bestand && a.globalid === b.globalid);

/** The tab of the asset register: the installations of the building, linked to the model, with their maintenance. */
export function AssetsPanel({ host, beeld, selectie }: ExtensionProps) {
  const { t } = useTranslation();
  const opslag = useOpslag(host.opslag, "assets", leesRegister);
  const register = opslag.gegevens;
  const [open, setOpen] = useState<string | null>(null);
  const [zoek, setZoek] = useState("");
  const [filter, setFilter] = useState<Staat | null>(null);
  const [categorie, setCategorie] = useState("");
  const [kleur, setKleur] = useState(true);
  const [overnemen, setOvernemen] = useState<{ categorieen: string[]; bezig: boolean; melding: string | null } | null>(null);
  const [documenten, setDocumenten] = useState<DocumentInfo[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const nu = vandaag();

  useEffect(() => {
    host.documenten?.lijst().then(setDocumenten, () => setDocumenten([]));
  }, [host]);

  const geselecteerd: Element | null = selectie ? { bestand: selectie.bron.sleutel, globalid: selectie.globalid } : null;
  const vanSelectie = register?.assets.find((a) => zelfde(a.element, geselecteerd)) ?? null;

  // A click on an element in the view opens its asset.
  const vanSelectieId = vanSelectie?.id ?? null;
  useEffect(() => {
    if (vanSelectieId) setOpen(vanSelectieId);
  }, [vanSelectieId]);

  // Colour the model by state, and take the colours away when the tab closes.
  useEffect(() => {
    if (!register || !kleur) {
      beeld.kleur([]);
      return;
    }
    const palet = kleuren();
    const per = new Map<Staat, Element[]>();
    for (const a of register.assets) if (a.element) per.set(staat(a, nu), [...(per.get(staat(a, nu)) ?? []), a.element]);
    beeld.kleur([...per].map(([s, elementen]) => ({ kleur: palet[s], elementen })));
  }, [register, kleur, beeld, nu]);
  useEffect(() => () => beeld.kleur([]), [beeld]);

  const telling = useMemo(() => {
    const uit = Object.fromEntries(STATEN.map((s) => [s, 0])) as Record<Staat, number>;
    for (const a of register?.assets ?? []) uit[staat(a, nu)] += 1;
    return uit;
  }, [register, nu]);

  const zichtbaar = useMemo(() => {
    const z = zoek.trim().toLowerCase();
    return (register?.assets ?? [])
      .filter((a) => !filter || staat(a, nu) === filter)
      .filter((a) => !categorie || a.categorie === categorie)
      .filter((a) => !z || [a.code, a.naam, a.merk, a.model, a.serienummer, a.verdieping ?? ""].some((v) => v.toLowerCase().includes(z)))
      .sort((a, b) => a.code.localeCompare(b.code, "nl", { numeric: true }));
  }, [register, zoek, filter, categorie, nu]);

  const zet = (volgende: Register) => opslag.wijzig(volgende);
  const wijzigAsset = (asset: Asset) =>
    register && zet({ ...register, assets: register.assets.map((a) => (a.id === asset.id ? asset : a)) });

  const eigenschappenVan = async (elementen: (Element & { bron: ModelSource })[]) => {
    const uit = new Map<string, ElementProperties>();
    const perBron = new Map<string, typeof elementen>();
    for (const e of elementen) perBron.set(JSON.stringify(e.bron), [...(perBron.get(JSON.stringify(e.bron)) ?? []), e]);
    for (const [bron, lijst] of perBron) {
      for (let i = 0; i < lijst.length; i += EIGENSCHAPPEN_PER_KEER) {
        const stuk = lijst.slice(i, i + EIGENSCHAPPEN_PER_KEER);
        const gevonden = await host.eigenschappen(JSON.parse(bron), stuk.map((e) => e.globalid));
        for (const e of stuk) if (gevonden[e.globalid]) uit.set(`${e.bestand}#${e.globalid}`, gevonden[e.globalid]);
      }
    }
    return uit;
  };

  // Take over the elements of the chosen categories from the models in the view, with their manufacturer data.
  const neemOver = async () => {
    if (!register || !overnemen) return;
    setOvernemen({ ...overnemen, bezig: true, melding: null });
    try {
      const gekozen = register.categorieen.filter((c) => overnemen.categorieen.includes(c.id));
      const gevonden = await beeld.vanKlassen(gekozen.flatMap((c) => c.klassen));
      const nieuw = nieuweElementen(register, gevonden).slice(0, MAX_ASSETS - register.assets.length);
      const eigenschappen = await eigenschappenVan(nieuw);
      const namen = await verdiepingNamen(beeld, host);
      let volgende = register;
      for (const e of nieuw) {
        const gevonden = assetUitElement(volgende, { bestand: e.bestand, globalid: e.globalid }, e.klasse, eigenschappen.get(`${e.bestand}#${e.globalid}`) ?? null);
        const asset = { ...gevonden, verdieping: gevonden.verdieping ? (namen.get(gevonden.verdieping) ?? gevonden.verdieping) : null };
        volgende = { ...volgende, assets: [...volgende.assets, asset] };
      }
      if (nieuw.length) zet(volgende);
      setOvernemen({ ...overnemen, bezig: false, melding: t("assets.overgenomen", { nieuw: nieuw.length, gevonden: gevonden.length }) });
    } catch (e) {
      setOvernemen({ ...overnemen, bezig: false, melding: describe(e) });
    }
  };

  const vanGeselecteerd = async () => {
    if (!register || !selectie || !geselecteerd) return;
    try {
      const eigenschappen = (await host.eigenschappen(selectie.bron, [selectie.globalid]))[selectie.globalid] ?? null;
      const gevonden = assetUitElement(register, geselecteerd, eigenschappen?.klasse ?? "IfcProduct", eigenschappen);
      const verdieping = gevonden.verdieping ? ((await verdiepingNamen(beeld, host)).get(gevonden.verdieping) ?? gevonden.verdieping) : null;
      const asset = { ...gevonden, verdieping };
      zet({ ...register, assets: [...register.assets, asset] });
      setOpen(asset.id);
    } catch (e) {
      setFout(describe(e));
    }
  };

  const exporteer = () => {
    if (!register) return;
    const blob = new Blob(["﻿", naarCsv(register, nu)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `assets-${nu}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const asset = register?.assets.find((a) => a.id === open) ?? null;

  if (!register) {
    return (
      <div className="assets">
        {opslag.fout ? <p className="viewer__error">{opslag.fout.melding}</p> : <p className="viewer__hint">{t("assets.laden")}</p>}
      </div>
    );
  }

  return (
    <div className="assets">
      <div className="assets__kop">
        <strong>{t("assets.titel", { aantal: register.assets.length })}</strong>
        <span className="assets__opslag">{t(`opslag.${opslag.staat}`)}</span>
      </div>
      {(fout || opslag.fout) && (
        <div className="viewer__error">
          {fout ?? opslag.fout?.melding}{" "}
          {opslag.fout?.verouderd && (
            <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => void opslag.herlaad()}>
              {t("opslag.herlaad")}
            </button>
          )}
        </div>
      )}

      {asset ? (
        <AssetDetail
          asset={asset}
          categorieen={register.categorieen}
          documenten={documenten}
          wijzig={wijzigAsset}
          verwijder={() => {
            zet({ ...register, assets: register.assets.filter((a) => a.id !== asset.id) });
            setOpen(null);
          }}
          toon={() => asset.element && beeld.selecteer(asset.element)}
          sluit={() => setOpen(null)}
        />
      ) : (
        <>
          <div className="assets__staten" role="group" aria-label={t("assets.filter_staat")}>
            {STATEN.filter((s) => telling[s] > 0).map((s) => (
              <button
                key={s}
                type="button"
                className={`staat staat--${s}`}
                aria-pressed={filter === s}
                onClick={() => setFilter(filter === s ? null : s)}
              >
                {t(`assets.staat_${s}`)} · {telling[s]}
              </button>
            ))}
          </div>

          {geselecteerd && !vanSelectie && (
            <div className="assets__selectie">
              <span>{t("assets.selectie_zonder")}</span>
              <button type="button" className="oa-btn oa-btn--primary oa-btn--sm" onClick={() => void vanGeselecteerd()}>
                {t("assets.maak_van_selectie")}
              </button>
            </div>
          )}

          <div className="assets__balk">
            <input
              className="oa-input"
              type="search"
              aria-label={t("assets.zoek")}
              placeholder={t("assets.zoek")}
              value={zoek}
              onChange={(e) => setZoek(e.target.value)}
            />
            <select className="oa-input" aria-label={t("assets.categorie")} value={categorie} onChange={(e) => setCategorie(e.target.value)}>
              <option value="">{t("assets.alle_categorieen")}</option>
              {register.categorieen.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.naam}
                </option>
              ))}
            </select>
          </div>
          <div className="assets__balk">
            <label className="assets__vink">
              <input type="checkbox" checked={kleur} onChange={(e) => setKleur(e.target.checked)} />
              {t("assets.kleur")}
            </label>
            <div className="assets__knoppen">
              <button
                type="button"
                className="oa-btn oa-btn--secondary oa-btn--sm"
                onClick={() =>
                  setOvernemen(overnemen ? null : { categorieen: register.categorieen.filter((c) => c.klassen.length && c.id !== "ruimtes").map((c) => c.id), bezig: false, melding: null })
                }
              >
                {t("assets.uit_model")}
              </button>
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={exporteer} disabled={!register.assets.length}>
                {t("assets.export")}
              </button>
            </div>
          </div>

          {overnemen && (
            <section className="assets__overnemen" aria-label={t("assets.uit_model")}>
              <p className="viewer__hint">{t("assets.uit_model_uitleg")}</p>
              {register.categorieen.map((c) => (
                <label key={c.id} className="assets__vink">
                  <input
                    type="checkbox"
                    checked={overnemen.categorieen.includes(c.id)}
                    onChange={(e) =>
                      setOvernemen({
                        ...overnemen,
                        categorieen: e.target.checked ? [...overnemen.categorieen, c.id] : overnemen.categorieen.filter((x) => x !== c.id),
                      })
                    }
                  />
                  <span>
                    {c.naam} <small>{c.klassen.join(", ")}</small>
                  </span>
                </label>
              ))}
              <div className="assets__knoppen">
                <button
                  type="button"
                  className="oa-btn oa-btn--primary oa-btn--sm"
                  disabled={overnemen.bezig || !overnemen.categorieen.length}
                  onClick={() => void neemOver()}
                >
                  {overnemen.bezig ? t("assets.bezig") : t("assets.neem_over")}
                </button>
              </div>
              {overnemen.melding && <p className="viewer__hint">{overnemen.melding}</p>}
            </section>
          )}

          {register.assets.length === 0 && !overnemen && <p className="viewer__hint">{t("assets.leeg")}</p>}
          <ul className="assets__lijst">
            {zichtbaar.map((a) => {
              const s = staat(a, nu);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    className="assets__item"
                    onClick={() => {
                      setOpen(a.id);
                      if (a.element) beeld.selecteer(a.element);
                    }}
                  >
                    <span className={`assets__stip staat--${s}`} aria-label={t(`assets.staat_${s}`)} />
                    <span className="assets__code">{a.code}</span>
                    <span className="assets__naam">{a.naam}</span>
                    <span className="assets__datum">{volgendOnderhoud(a) ?? ""}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
