import { useTranslation } from "react-i18next";
import { Getal, Veld } from "./velden";
import { STATUSSEN, euro, prijsVan, typeVan, wisselOptie, type Kavel, type KavelStatus, type Waarschuwing, type Wijk } from "./wijk";

/** One plot: its house type and options with the price, its status and buyer, and its place in the plan. */
export function KavelDetail({
  wijk,
  kavel,
  waarschuwingen,
  magWijzigen,
  onWijzig,
  onVerwijder,
  onTerug,
  onToonModel,
}: {
  wijk: Wijk;
  kavel: Kavel;
  waarschuwingen: Waarschuwing[];
  magWijzigen: boolean;
  onWijzig: (wijziging: Partial<Kavel>) => void;
  onVerwijder: () => void;
  onTerug: () => void;
  /** Switches the IFC model of the type on in the view; absent when the type has none (or it is not ready). */
  onToonModel?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const type = typeVan(wijk, kavel);
  const uit = !magWijzigen;
  return (
    <div className="woningen__detail">
      <div className="issue__kop">
        <button type="button" className="oa-btn oa-btn--ghost oa-btn--sm" onClick={onTerug}>
          {t("woningen.terug")}
        </button>
        {magWijzigen && (
          <button type="button" className="oa-btn oa-btn--danger oa-btn--sm" onClick={onVerwijder}>
            {t("woningen.kavel_verwijderen")}
          </button>
        )}
      </div>
      <h3 className="inspector__title">{t("woningen.kavel_titel", { nummer: kavel.nummer })}</h3>
      {waarschuwingen.map((w, i) => (
        <p key={i} className="issue__waarschuwing">
          {t(`woningen.waarschuwing.${w.code}`, { nummer: wijk.kavels.find((k) => k.id === w.met)?.nummer ?? "" })}
        </p>
      ))}

      <section className="woningen__sectie">
        <h4 className="inspector__section-title">{t("woningen.woning")}</h4>
        <Veld label={t("woningen.woningtype")}>
          <select
            className="oa-input"
            value={kavel.type ?? ""}
            disabled={uit}
            onChange={(e) => onWijzig({ type: e.target.value || null, opties: [] })}
          >
            <option value="">{t("woningen.geen_type")}</option>
            {wijk.types.map((ty) => (
              <option key={ty.id} value={ty.id}>
                {`${ty.naam || t("woningen.naamloos")} · ${euro(ty.prijs, i18n.language)}`}
              </option>
            ))}
          </select>
        </Veld>
        {type && (
          <>
            <p className="woningen__maat">{t("woningen.type_maat", { breedte: type.breedte, diepte: type.diepte, lagen: type.bouwlagen, dak: t(`woningen.dak.${type.dak}`) })}</p>
            {onToonModel && (
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm woningen__los" onClick={onToonModel}>
                {t("woningen.toon_model")}
              </button>
            )}
            <fieldset className="woningen__opties" disabled={uit}>
              <legend className="oa-label">{t("woningen.opties")}</legend>
              {type.opties.length === 0 && <p className="viewer__hint">{t("woningen.geen_opties")}</p>}
              {type.opties.map((o) => (
                <label key={o.id} className="woningen__optie">
                  <input
                    type="checkbox"
                    checked={kavel.opties.includes(o.id)}
                    onChange={(e) => onWijzig({ opties: wisselOptie(type, kavel.opties, o.id, e.target.checked) })}
                  />
                  <span>{o.naam || t("woningen.naamloos")}</span>
                  <span className="woningen__prijs">{euro(o.prijs, i18n.language)}</span>
                </label>
              ))}
            </fieldset>
            <p className="woningen__totaal">
              <span>{t("woningen.prijs_woning")}</span>
              <strong>{euro(prijsVan(wijk, kavel), i18n.language)}</strong>
            </p>
          </>
        )}
      </section>

      <section className="woningen__sectie">
        <h4 className="inspector__section-title">{t("woningen.verkoop")}</h4>
        <div className="woningen__rij">
          <Veld label={t("woningen.status_label")}>
            <select className="oa-input" value={kavel.status} disabled={uit} onChange={(e) => onWijzig({ status: e.target.value as KavelStatus })}>
              {STATUSSEN.map((s) => (
                <option key={s} value={s}>
                  {t(`woningen.status.${s}`)}
                </option>
              ))}
            </select>
          </Veld>
          <Veld label={t("woningen.koper")}>
            <input className="oa-input" value={kavel.koper} disabled={uit} maxLength={140} onChange={(e) => onWijzig({ koper: e.target.value })} />
          </Veld>
        </div>
      </section>

      <section className="woningen__sectie">
        <h4 className="inspector__section-title">{t("woningen.kavel")}</h4>
        <div className="woningen__rij">
          <Veld label={t("woningen.nummer")} smal>
            <input className="oa-input" value={kavel.nummer} disabled={uit} maxLength={20} onChange={(e) => onWijzig({ nummer: e.target.value })} />
          </Veld>
          <Getal label={t("woningen.breedte")} waarde={kavel.breedte} min={1} max={500} disabled={uit} onChange={(breedte) => onWijzig({ breedte })} />
          <Getal label={t("woningen.diepte")} waarde={kavel.diepte} min={1} max={500} disabled={uit} onChange={(diepte) => onWijzig({ diepte })} />
        </div>
        <div className="woningen__rij">
          <Getal label="x (m)" waarde={kavel.x} disabled={uit} onChange={(x) => onWijzig({ x })} />
          <Getal label="y (m)" waarde={kavel.y} disabled={uit} onChange={(y) => onWijzig({ y })} />
          <Getal label={t("woningen.rotatie")} waarde={kavel.rotatie} min={-360} max={360} disabled={uit} onChange={(rotatie) => onWijzig({ rotatie })} />
        </div>
        {magWijzigen && (
          <button type="button" className="oa-btn oa-btn--ghost oa-btn--sm woningen__los" onClick={() => onWijzig({ rotatie: (kavel.rotatie + 90) % 360 })}>
            {t("woningen.kwartslag")}
          </button>
        )}
        <p className="woningen__maat">{t("woningen.kavel_oppervlak", { m2: Math.round(kavel.breedte * kavel.diepte) })}</p>
      </section>
    </div>
  );
}
