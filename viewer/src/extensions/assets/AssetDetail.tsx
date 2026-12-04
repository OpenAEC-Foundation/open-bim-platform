import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DocumentInfo } from "../../host/BimHost";
import { Veld, leesGetal } from "../woningen/velden";
import {
  STATUSSEN,
  garantieVerlopen,
  laatsteOnderhoud,
  nieuwId,
  staat,
  vandaag,
  volgendOnderhoud,
  type Asset,
  type AssetStatus,
  type Categorie,
  type Conditie,
} from "./register";

type Props = {
  asset: Asset;
  categorieen: Categorie[];
  documenten: DocumentInfo[];
  wijzig(asset: Asset): void;
  verwijder(): void;
  toon(): void;
  sluit(): void;
};

/** One asset: its product data, maintenance, condition, reports and documents. */
export function AssetDetail({ asset, categorieen, documenten, wijzig, verwijder, toon, sluit }: Props) {
  const { t } = useTranslation();
  const [onderhoud, setOnderhoud] = useState({ datum: vandaag(), omschrijving: "", door: "" });
  const [melding, setMelding] = useState("");
  const [zeker, setZeker] = useState(false);
  const zet = <K extends keyof Asset>(veld: K, waarde: Asset[K]) => wijzig({ ...asset, [veld]: waarde });
  const s = staat(asset);
  const volgende = volgendOnderhoud(asset);
  const vrijeDocumenten = documenten.filter((d) => !asset.documenten.includes(d.bron.sleutel));

  return (
    <section className="asset" aria-label={asset.code || asset.naam}>
      <div className="asset__kop">
        <div>
          <strong>{asset.code}</strong> {asset.naam}
        </div>
        <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={sluit}>
          {t("assets.terug")}
        </button>
      </div>
      <div className="asset__staat">
        <span className={`staat staat--${s}`}>{t(`assets.staat_${s}`)}</span>
        {asset.element && (
          <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={toon}>
            {t("assets.toon")}
          </button>
        )}
      </div>

      <div className="asset__velden">
        <Veld label={t("assets.code")}>
          <input className="oa-input" value={asset.code} onChange={(e) => zet("code", e.target.value)} />
        </Veld>
        <Veld label={t("assets.naam")}>
          <input className="oa-input" value={asset.naam} onChange={(e) => zet("naam", e.target.value)} />
        </Veld>
        <Veld label={t("assets.categorie")}>
          <select
            className="oa-input"
            value={asset.categorie ?? ""}
            onChange={(e) => {
              const categorie = categorieen.find((c) => c.id === e.target.value) ?? null;
              wijzig({ ...asset, categorie: categorie?.id ?? null, interval: asset.interval ?? categorie?.interval ?? null });
            }}
          >
            <option value="">{t("assets.geen_categorie")}</option>
            {categorieen.map((c) => (
              <option key={c.id} value={c.id}>
                {c.naam}
              </option>
            ))}
          </select>
        </Veld>
        <Veld label={t("assets.status")}>
          <select className="oa-input" value={asset.status} onChange={(e) => zet("status", e.target.value as AssetStatus)}>
            {STATUSSEN.map((st) => (
              <option key={st} value={st}>
                {t(`assets.status_${st}`)}
              </option>
            ))}
          </select>
        </Veld>
        <Veld label={t("assets.merk")}>
          <input className="oa-input" value={asset.merk} onChange={(e) => zet("merk", e.target.value)} />
        </Veld>
        <Veld label={t("assets.model")}>
          <input className="oa-input" value={asset.model} onChange={(e) => zet("model", e.target.value)} />
        </Veld>
        <Veld label={t("assets.serienummer")}>
          <input className="oa-input" value={asset.serienummer} onChange={(e) => zet("serienummer", e.target.value)} />
        </Veld>
        <Veld label={t("assets.verdieping")}>
          <input className="oa-input" value={asset.verdieping ?? ""} onChange={(e) => zet("verdieping", e.target.value || null)} />
        </Veld>
        <Veld label={t("assets.installatie")}>
          <input
            className="oa-input"
            type="date"
            value={asset.installatie ?? ""}
            onChange={(e) => zet("installatie", e.target.value || null)}
          />
        </Veld>
        <Veld label={t("assets.garantie")}>
          <input
            className="oa-input"
            type="date"
            value={asset.garantieTot ?? ""}
            aria-invalid={garantieVerlopen(asset)}
            onChange={(e) => zet("garantieTot", e.target.value || null)}
          />
        </Veld>
        <Veld label={t("assets.interval")}>
          <input
            className="oa-input"
            inputMode="numeric"
            value={asset.interval ?? ""}
            onChange={(e) => {
              const n = leesGetal(e.target.value);
              zet("interval", n && n > 0 ? Math.round(n) : null);
            }}
          />
        </Veld>
        <Veld label={t("assets.conditie")}>
          <select
            className="oa-input"
            value={asset.conditie ?? ""}
            onChange={(e) => zet("conditie", e.target.value ? (Number(e.target.value) as Conditie) : null)}
          >
            <option value="">{t("assets.niet_gemeten")}</option>
            {[1, 2, 3, 4, 5, 6].map((c) => (
              <option key={c} value={c}>
                {t(`assets.conditie_${c}`)}
              </option>
            ))}
          </select>
        </Veld>
      </div>

      <dl className="asset__feiten">
        <dt>{t("assets.laatste")}</dt>
        <dd>{laatsteOnderhoud(asset) ?? "—"}</dd>
        <dt>{t("assets.volgende")}</dt>
        <dd>{volgende ?? "—"}</dd>
        {asset.klasse && (
          <>
            <dt>{t("assets.klasse")}</dt>
            <dd>{asset.klasse}</dd>
          </>
        )}
        {asset.element && (
          <>
            <dt>GlobalId</dt>
            <dd className="asset__guid">{asset.element.globalid}</dd>
          </>
        )}
      </dl>

      <h4>{t("assets.meldingen")}</h4>
      <ul className="asset__regels">
        {asset.meldingen.map((m) => (
          <li key={m.id} className={m.open ? "asset__regel asset__regel--open" : "asset__regel"}>
            <span>
              {m.datum} · {m.omschrijving}
            </span>
            <button
              type="button"
              className="oa-btn oa-btn--secondary oa-btn--sm"
              onClick={() => zet("meldingen", asset.meldingen.map((x) => (x.id === m.id ? { ...x, open: !x.open } : x)))}
            >
              {m.open ? t("assets.afhandelen") : t("assets.heropenen")}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="asset__toevoegen"
        onSubmit={(e) => {
          e.preventDefault();
          if (!melding.trim()) return;
          zet("meldingen", [{ id: nieuwId(), datum: vandaag(), omschrijving: melding.trim(), open: true }, ...asset.meldingen]);
          setMelding("");
        }}
      >
        <input
          className="oa-input"
          aria-label={t("assets.nieuwe_melding")}
          placeholder={t("assets.nieuwe_melding")}
          value={melding}
          onChange={(e) => setMelding(e.target.value)}
        />
        <button type="submit" className="oa-btn oa-btn--secondary oa-btn--sm" disabled={!melding.trim()}>
          {t("assets.melden")}
        </button>
      </form>

      <h4>{t("assets.onderhoud")}</h4>
      <ul className="asset__regels">
        {[...asset.onderhoud]
          .sort((a, b) => b.datum.localeCompare(a.datum))
          .map((o) => (
            <li key={o.id} className="asset__regel">
              <span>
                {o.datum} · {o.omschrijving}
                {o.door && ` (${o.door})`}
              </span>
            </li>
          ))}
      </ul>
      <form
        className="asset__toevoegen asset__toevoegen--onderhoud"
        onSubmit={(e) => {
          e.preventDefault();
          if (!onderhoud.datum || !onderhoud.omschrijving.trim()) return;
          zet("onderhoud", [...asset.onderhoud, { id: nieuwId(), ...onderhoud, omschrijving: onderhoud.omschrijving.trim() }]);
          setOnderhoud({ datum: vandaag(), omschrijving: "", door: "" });
        }}
      >
        <input
          className="oa-input"
          type="date"
          aria-label={t("assets.datum")}
          value={onderhoud.datum}
          onChange={(e) => setOnderhoud({ ...onderhoud, datum: e.target.value })}
        />
        <input
          className="oa-input"
          aria-label={t("assets.omschrijving")}
          placeholder={t("assets.omschrijving")}
          value={onderhoud.omschrijving}
          onChange={(e) => setOnderhoud({ ...onderhoud, omschrijving: e.target.value })}
        />
        <input
          className="oa-input"
          aria-label={t("assets.door")}
          placeholder={t("assets.door")}
          value={onderhoud.door}
          onChange={(e) => setOnderhoud({ ...onderhoud, door: e.target.value })}
        />
        <button type="submit" className="oa-btn oa-btn--secondary oa-btn--sm" disabled={!onderhoud.omschrijving.trim()}>
          {t("assets.onderhoud_vastleggen")}
        </button>
      </form>

      <h4>{t("assets.documenten")}</h4>
      <ul className="asset__regels">
        {asset.documenten.map((sleutel) => (
          <li key={sleutel} className="asset__regel">
            <span>{documenten.find((d) => d.bron.sleutel === sleutel)?.naam ?? sleutel}</span>
            <button
              type="button"
              className="oa-btn oa-btn--secondary oa-btn--sm"
              onClick={() => zet("documenten", asset.documenten.filter((d) => d !== sleutel))}
            >
              {t("assets.ontkoppel")}
            </button>
          </li>
        ))}
      </ul>
      {vrijeDocumenten.length > 0 && (
        <Veld label={t("assets.document_koppelen")}>
          <select
            className="oa-input"
            value=""
            onChange={(e) => e.target.value && zet("documenten", [...asset.documenten, e.target.value])}
          >
            <option value="">{t("assets.kies_document")}</option>
            {vrijeDocumenten.map((d) => (
              <option key={d.bron.sleutel} value={d.bron.sleutel}>
                {d.map ? `${d.map} / ${d.naam}` : d.naam}
              </option>
            ))}
          </select>
        </Veld>
      )}

      <Veld label={t("assets.notities")}>
        <textarea className="oa-input" rows={3} value={asset.notities} onChange={(e) => zet("notities", e.target.value)} />
      </Veld>

      <div className="asset__kop">
        {zeker ? (
          <>
            <span>{t("assets.zeker")}</span>
            <button type="button" className="oa-btn oa-btn--danger oa-btn--sm" onClick={verwijder}>
              {t("assets.verwijder")}
            </button>
            <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => setZeker(false)}>
              {t("assets.annuleren")}
            </button>
          </>
        ) : (
          <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => setZeker(true)}>
            {t("assets.verwijder")}
          </button>
        )}
      </div>
    </section>
  );
}
