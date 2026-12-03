import { useTranslation } from "react-i18next";
import type { ModelInfo } from "../../host/BimHost";
import { Getal, Veld } from "./velden";
import { DAKEN, EFFECT_SOORTEN, MAX_OPTIES, nieuwId, standaardEffect, type Dak, type EffectSoort, type Optie, type Woningtype } from "./wijk";

/** One house type of the catalogue: its sizes, roof and base price, the IFC model it comes from and its options. */
export function TypeDetail({
  type,
  gebruikt,
  modellen,
  magWijzigen,
  onWijzig,
  onVerwijder,
  onTerug,
}: {
  type: Woningtype;
  /** How many plots have this type. */
  gebruikt: number;
  modellen: ModelInfo[];
  magWijzigen: boolean;
  onWijzig: (wijziging: Partial<Woningtype>) => void;
  onVerwijder: () => void;
  onTerug: () => void;
}) {
  const { t } = useTranslation();
  const uit = !magWijzigen;
  const zetOptie = (id: string, wijziging: Partial<Optie>) => onWijzig({ opties: type.opties.map((o) => (o.id === id ? { ...o, ...wijziging } : o)) });
  return (
    <div className="woningen__detail">
      <div className="issue__kop">
        <button type="button" className="oa-btn oa-btn--ghost oa-btn--sm" onClick={onTerug}>
          {t("woningen.terug")}
        </button>
        {magWijzigen && (
          <button type="button" className="oa-btn oa-btn--danger oa-btn--sm" onClick={onVerwijder}>
            {t("woningen.type_verwijderen")}
          </button>
        )}
      </div>
      {gebruikt > 0 && <p className="woningen__maat">{t("woningen.type_gebruikt", { count: gebruikt })}</p>}

      <section className="woningen__sectie">
        <div className="woningen__rij">
          <Veld label={t("woningen.naam")}>
            <input className="oa-input" value={type.naam} disabled={uit} maxLength={140} onChange={(e) => onWijzig({ naam: e.target.value })} />
          </Veld>
          <Veld label={t("woningen.kleur")} smal>
            <input className="woningen__kleur" type="color" value={type.kleur} disabled={uit} onChange={(e) => onWijzig({ kleur: e.target.value })} />
          </Veld>
        </div>
        <div className="woningen__rij">
          <Getal label={t("woningen.breedte")} waarde={type.breedte} min={2} max={60} disabled={uit} onChange={(breedte) => onWijzig({ breedte })} />
          <Getal label={t("woningen.diepte")} waarde={type.diepte} min={2} max={60} disabled={uit} onChange={(diepte) => onWijzig({ diepte })} />
          <Getal label={t("woningen.bouwlagen")} waarde={type.bouwlagen} min={1} max={12} disabled={uit} onChange={(n) => onWijzig({ bouwlagen: Math.round(n) })} />
        </div>
        <div className="woningen__rij">
          <Veld label={t("woningen.dak_label")}>
            <select className="oa-input" value={type.dak} disabled={uit} onChange={(e) => onWijzig({ dak: e.target.value as Dak })}>
              {DAKEN.map((d) => (
                <option key={d} value={d}>
                  {t(`woningen.dak.${d}`)}
                </option>
              ))}
            </select>
          </Veld>
          <Getal label={t("woningen.basisprijs")} waarde={type.prijs} min={0} max={1e9} smal={false} disabled={uit} onChange={(n) => onWijzig({ prijs: Math.round(n) })} />
        </div>
        <Veld label={t("woningen.model")}>
          <select className="oa-input" value={type.model ?? ""} disabled={uit} onChange={(e) => onWijzig({ model: e.target.value || null })}>
            <option value="">{t("woningen.geen_model")}</option>
            {type.model && !modellen.some((m) => m.bron.sleutel === type.model) && <option value={type.model}>{type.model}</option>}
            {modellen.map((m) => (
              <option key={m.bron.sleutel} value={m.bron.sleutel}>
                {m.naam}
              </option>
            ))}
          </select>
        </Veld>
      </section>

      <section className="woningen__sectie">
        <h4 className="inspector__section-title">{t("woningen.opties")}</h4>
        {type.opties.length === 0 && <p className="viewer__hint">{t("woningen.geen_opties")}</p>}
        {type.opties.map((o) => (
          <div key={o.id} className="woningen__optie-bewerk">
            <div className="woningen__rij">
              <Veld label={t("woningen.naam")}>
                <input className="oa-input" value={o.naam} disabled={uit} maxLength={140} onChange={(e) => zetOptie(o.id, { naam: e.target.value })} />
              </Veld>
              <Getal label={t("woningen.prijs")} waarde={o.prijs} min={-1e9} max={1e9} disabled={uit} onChange={(n) => zetOptie(o.id, { prijs: Math.round(n) })} />
            </div>
            <div className="woningen__rij">
              <Veld label={t("woningen.effect_label")}>
                <select
                  className="oa-input"
                  value={o.effect?.soort ?? ""}
                  disabled={uit}
                  onChange={(e) => zetOptie(o.id, { effect: standaardEffect(e.target.value as EffectSoort | "") })}
                >
                  <option value="">{t("woningen.effect.geen")}</option>
                  {EFFECT_SOORTEN.map((s) => (
                    <option key={s} value={s}>
                      {t(`woningen.effect.${s}`)}
                    </option>
                  ))}
                </select>
              </Veld>
              {o.effect?.soort === "uitbouw" && (
                <Getal label={t("woningen.diepte")} waarde={o.effect.diepte} min={0.3} max={10} disabled={uit} onChange={(diepte) => zetOptie(o.id, { effect: { soort: "uitbouw", diepte } })} />
              )}
              {o.effect?.soort === "garage" && (
                <>
                  <Getal label={t("woningen.breedte")} waarde={o.effect.breedte} min={2} max={12} disabled={uit} onChange={(breedte) => o.effect?.soort === "garage" && zetOptie(o.id, { effect: { ...o.effect, breedte } })} />
                  <Getal label={t("woningen.diepte")} waarde={o.effect.diepte} min={3} max={15} disabled={uit} onChange={(diepte) => o.effect?.soort === "garage" && zetOptie(o.id, { effect: { ...o.effect, diepte } })} />
                </>
              )}
              {o.effect?.soort === "dakkapel" && (
                <Veld label={t("woningen.zijde")} smal>
                  <select className="oa-input" value={o.effect.zijde} disabled={uit} onChange={(e) => zetOptie(o.id, { effect: { soort: "dakkapel", zijde: e.target.value === "voor" ? "voor" : "achter" } })}>
                    <option value="voor">{t("woningen.voor")}</option>
                    <option value="achter">{t("woningen.achter")}</option>
                  </select>
                </Veld>
              )}
              {magWijzigen && (
                <button
                  type="button"
                  className="oa-btn oa-btn--ghost oa-btn--sm woningen__weg"
                  aria-label={t("woningen.optie_verwijderen", { naam: o.naam })}
                  onClick={() => onWijzig({ opties: type.opties.filter((x) => x.id !== o.id) })}
                >
                  ×
                </button>
              )}
            </div>
          </div>
        ))}
        {magWijzigen && type.opties.length < MAX_OPTIES && (
          <button
            type="button"
            className="oa-btn oa-btn--secondary oa-btn--sm woningen__los"
            onClick={() => onWijzig({ opties: [...type.opties, { id: nieuwId("optie"), naam: "", prijs: 0, effect: null }] })}
          >
            {t("woningen.optie_toevoegen")}
          </button>
        )}
      </section>
    </div>
  );
}
