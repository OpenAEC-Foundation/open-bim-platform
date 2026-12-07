import type { PDFDocumentProxy } from "pdfjs-dist";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import type { DocumentInfo } from "../../host/BimHost";
import type { Extensions, Topic, Vec3 } from "../../model/bcf";
import { nieuwTopic, type IssueForm } from "../../model/issues";
import { describe } from "../../ui/format";
import { leesRegister, type Asset } from "../assets/register";
import type { ExtensionProps } from "../index";
import { useOpslag } from "../opslag";
import { verdiepingNamen } from "../verdiepingen";
import { Blad, type Merk } from "./Blad";
import { IssueKaart, NieuwIssueOpBlad } from "./IssueOpBlad";
import { issuesOpBlad, type IssuePunt } from "./issues";
import {
  cameraOpBlad,
  cameraOpPunt,
  draaiing,
  koppelingVanPlan,
  leesGegevens,
  maakKoppeling,
  modelPunt,
  opNiveau,
  planTekeningen,
  raadVerdieping,
  schaal,
  transform,
  type Koppeling,
  type Punt,
  type Tekening,
  type TekeningenGegevens,
} from "./koppeling";
import { openPdf } from "./pdf";
import { velVanPagina, velVanSvg, type Vel } from "./vel";
import { bladVlak, ruimVlakOp } from "./vlak";
import "./tekeningen.css";

/** A pin shows this much of the title of its issue. */
const LABEL_TEKENS = 22;

/** The steps of linking: a point on the sheet, the same point in the model, and again for a second point. */
type Stap = { blad: Punt[]; model: Vec3[] };

/**
 * The tab of the drawings, next to the 3D view: the PDFs of the model folder, each linked to a level by hand, and the
 * floor plans the kern cut from the models, which come linked.
 */
export function TekeningenPanel({ host, modellen, overlay, hoofd, beeld, selectie, openIssue }: ExtensionProps) {
  const { t } = useTranslation();
  const opslag = useOpslag(host.opslag, "tekeningen", leesGegevens);
  const [documenten, setDocumenten] = useState<DocumentInfo[] | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [open, setOpen] = useState<Tekening | null>(null);
  const [vel, setVel] = useState<Vel | null>(null);
  const [paginas, setPaginas] = useState<{ nummer: number; totaal: number }>({ nummer: 1, totaal: 1 });
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const [stap, setStap] = useState<Stap | null>(null);
  const [camera, setCamera] = useState<{ punt: Punt; richting: Punt | null } | null>(null);
  const [elementPunt, setElementPunt] = useState<Punt | null>(null);
  const [assetsAan, setAssetsAan] = useState(false);
  const [assetMerken, setAssetMerken] = useState<Merk[]>([]);
  const [gerenderd, setGerenderd] = useState<HTMLCanvasElement | null>(null);
  const coordinatie = host.coordinatie;
  const [issuesAan, setIssuesAan] = useState(true);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [extensions, setExtensions] = useState<Extensions | null>(null);
  const [issuePunten, setIssuePunten] = useState<IssuePunt[]>([]);
  const [gekozen, setGekozen] = useState<string | null>(null);
  /** Putting an issue on the drawing: waiting for the click, or the clicked point while the form is filled in. */
  const [plaatsen, setPlaatsen] = useState<"kies" | { blad: Punt } | null>(null);
  const [bezig, setBezig] = useState(false);

  const gegevens = opslag.gegevens;
  const bewaard = open && gegevens ? (gegevens.koppelingen[open.sleutel] ?? null) : null;
  // A plan from the model brings its own link; only whether it lies in the 3D view is kept.
  const koppeling = useMemo(
    () => (open?.soort === "model" ? koppelingVanPlan(open.plan, bewaard?.in3d ?? false) : bewaard),
    [open, bewaard],
  );
  const plannen = useMemo(() => planTekeningen(modellen), [modellen]);
  const tr = useMemo(() => (koppeling ? transform(koppeling.punten) : null), [koppeling]);
  const [verdiepingen, setVerdiepingen] = useState<string[]>([]);

  // The names of the storeys of the models in the view (the index counts per storey by GlobalId).
  const klaar = modellen.filter((m) => m.status === "klaar").length;
  useEffect(() => {
    if (!klaar) return;
    let weg = false;
    void verdiepingNamen(beeld, host).then((namen) => {
      if (!weg) setVerdiepingen([...new Set(namen.values())].sort());
    });
    return () => {
      weg = true;
    };
  }, [klaar, beeld, host]);

  useEffect(() => {
    host.documenten
      ?.lijst()
      .then(setDocumenten)
      .catch((e) => setFout(describe(e)));
  }, [host]);

  // Open the chosen drawing: the first page of a PDF, or the plan of a storey.
  useEffect(() => {
    setVel(null);
    setGerenderd(null);
    setPaginas({ nummer: 1, totaal: 1 });
    if (!open) return;
    let weg = false;
    if (open.soort === "model") {
      host
        .laad(open.bron, open.plan.naam)
        .then((svg) => !weg && setVel(velVanSvg(svg, open.plan.breedte, open.plan.hoogte)))
        .catch((e) => !weg && setFout(describe(e)));
      return () => {
        weg = true;
      };
    }
    if (!host.documenten) return;
    host.documenten
      .laad(open.doc.bron)
      .then(openPdf)
      .then(async (pdf) => {
        if (weg) return void pdf.destroy();
        pdfRef.current = pdf;
        setPaginas({ nummer: 1, totaal: pdf.numPages });
        setVel(velVanPagina(await pdf.getPage(1)));
      })
      .catch((e) => !weg && setFout(describe(e)));
    return () => {
      weg = true;
      void pdfRef.current?.destroy();
      pdfRef.current = null;
    };
  }, [open, host]);

  const naarPagina = async (nummer: number) => {
    const pdf = pdfRef.current;
    if (!pdf || nummer < 1 || nummer > pdf.numPages) return;
    setPaginas({ nummer, totaal: pdf.numPages });
    setVel(velVanPagina(await pdf.getPage(nummer)));
  };

  // The drawing next to the 3D view while one is open.
  useEffect(() => {
    beeld.indeling(open ? "naast" : "over");
  }, [open, beeld]);
  useEffect(() => () => beeld.indeling("over"), [beeld]);

  // Where the camera stands, on the sheet; follows every move of the camera.
  useEffect(() => {
    if (!tr) {
      setCamera(null);
      return;
    }
    const werkBij = () => {
      const c = beeld.camera();
      setCamera(c ? cameraOpBlad(tr, c) : null);
    };
    werkBij();
    beeld.opCamera(werkBij);
    return () => beeld.opCamera(null);
  }, [tr, beeld]);

  // The selected element on the sheet ("3D on 2D").
  useEffect(() => {
    setElementPunt(null);
    if (!tr || !selectie) return;
    let weg = false;
    void beeld.midden([{ bestand: selectie.bron.sleutel, globalid: selectie.globalid }]).then((p) => {
      if (!weg && p && koppeling && opNiveau(p[2], koppeling)) setElementPunt(tr.naarBlad([p[0], p[1]]));
    });
    return () => {
      weg = true;
    };
  }, [tr, koppeling, selectie, beeld]);

  // The assets of the register on this level, as markers on the sheet.
  useEffect(() => {
    setAssetMerken([]);
    if (!tr || !koppeling || !assetsAan || !host.opslag) return;
    let weg = false;
    void (async () => {
      const register = leesRegister((await host.opslag!.laad("assets")).gegevens);
      const merken: Merk[] = [];
      for (const asset of register.assets) {
        if (!asset.element || !opDitNiveau(asset, koppeling)) continue;
        const p = await beeld.midden([asset.element]);
        if (weg) return;
        if (p && (asset.verdieping || opNiveau(p[2], koppeling))) {
          merken.push({ id: asset.id, punt: tr.naarBlad([p[0], p[1]]), soort: "asset", label: asset.code || asset.naam });
        }
      }
      if (!weg) setAssetMerken(merken);
    })();
    return () => {
      weg = true;
    };
  }, [tr, koppeling, assetsAan, host, beeld]);

  const laadIssues = useCallback(async () => {
    if (!coordinatie) return;
    try {
      const [e, lijst] = await Promise.all([coordinatie.instellingen(), coordinatie.issues()]);
      setExtensions(e);
      setTopics(lijst);
    } catch (e) {
      setFout(describe(e));
    }
  }, [coordinatie]);

  // The issues of the project, once a linked drawing is open.
  const gekoppeld = Boolean(tr);
  useEffect(() => {
    if (gekoppeld && issuesAan) void laadIssues();
  }, [gekoppeld, issuesAan, laadIssues]);

  // The issues of this level as pins on the sheet: at their own place, or where their elements are.
  const plekken = gegevens?.plekken;
  useEffect(() => {
    setIssuePunten([]);
    if (!tr || !koppeling || !issuesAan || !plekken) return;
    let weg = false;
    void issuesOpBlad(topics, plekken, tr, koppeling, beeld.midden).then((punten) => !weg && setIssuePunten(punten));
    return () => {
      weg = true;
    };
  }, [tr, koppeling, issuesAan, topics, plekken, beeld, klaar]);

  // Another drawing: the pin and the half-made issue belonged to the previous one.
  useEffect(() => {
    setGekozen(null);
    setPlaatsen(null);
  }, [open]);

  const bewaarIssue = async (form: IssueForm) => {
    if (!coordinatie || !tr || !koppeling || !gegevens || !plaatsen || plaatsen === "kies") return;
    setBezig(true);
    try {
      // The viewpoint of the issue: standing at its place on the drawing, as a click on the drawing would.
      const { topic, standpunt } = nieuwTopic(form, cameraOpPunt(tr, koppeling, plaatsen.blad, beeld.camera()), []);
      const gemaakt = await coordinatie.issueBewaar(topic);
      await coordinatie.standpuntBewaar(gemaakt.guid, standpunt);
      opslag.wijzig({ ...gegevens, plekken: { ...gegevens.plekken, [gemaakt.guid]: modelPunt(tr, koppeling, plaatsen.blad) } });
      setPlaatsen(null);
      setGekozen(gemaakt.guid);
      setFout(null);
      await laadIssues();
    } catch (e) {
      setFout(describe(e));
    } finally {
      setBezig(false);
    }
  };

  const plekWeg = (guid: string) => {
    if (!gegevens) return;
    const rest = { ...gegevens.plekken };
    delete rest[guid];
    opslag.wijzig({ ...gegevens, plekken: rest });
    setGekozen(null);
  };

  // A click on a pin shows the issue and walks the camera to it.
  const opMerk = (guid: string) => {
    const issue = issuePunten.find((i) => i.topic.guid === guid);
    if (!issue || !tr || !koppeling) return;
    setPlaatsen(null);
    setGekozen(guid);
    beeld.naarCamera(cameraOpPunt(tr, koppeling, issue.punt, beeld.camera()));
  };

  // The drawing as a plane in 3D, when asked.
  useEffect(() => {
    if (!tr || !koppeling?.in3d || !gerenderd || !vel) return;
    const vlak = bladVlak(gerenderd, vel.breedte, vel.hoogte, tr, koppeling, beeld.naarDrie);
    overlay.toon(vlak);
    return () => {
      overlay.toon(null);
      ruimVlakOp(vlak);
    };
  }, [tr, koppeling, gerenderd, vel, overlay, beeld]);

  useEffect(() => () => beeld.prikPunt(null), [beeld]);

  const zetKoppeling = useCallback(
    (sleutel: string, k: Koppeling | null) => {
      if (!gegevens) return;
      const koppelingen = { ...gegevens.koppelingen };
      if (k) koppelingen[sleutel] = k;
      else delete koppelingen[sleutel];
      opslag.wijzig({ ...gegevens, koppelingen } satisfies TekeningenGegevens);
    },
    [gegevens, opslag],
  );

  // Linking: after a point on the sheet the next click in the 3D view gives the model point.
  const vraagModelPunt = (huidig: Stap) => {
    beeld.prikPunt((punt) => {
      if (!punt) {
        setFout(t("tekeningen.geen_punt"));
        vraagModelPunt(huidig);
        return;
      }
      setFout(null);
      const volgende = { ...huidig, model: [...huidig.model, punt] };
      if (volgende.model.length < 2) {
        setStap(volgende);
        return;
      }
      setStap(null);
      if (!open) return;
      const k = maakKoppeling(
        [volgende.blad[0], volgende.blad[1]],
        [volgende.model[0], volgende.model[1]],
        koppeling?.verdieping ?? raadVerdieping(open.naam, verdiepingen),
      );
      if (!k) setFout(t("tekeningen.punten_te_dicht"));
      else zetKoppeling(open.sleutel, { ...k, in3d: koppeling?.in3d ?? false });
    });
  };

  const opKlik = (punt: Punt) => {
    if (stap) {
      // Only a sheet point is asked when as many sheet points as model points were given.
      if (stap.blad.length !== stap.model.length) return;
      const volgende = { ...stap, blad: [...stap.blad, punt] };
      setStap(volgende);
      vraagModelPunt(volgende);
      return;
    }
    if (plaatsen) {
      setGekozen(null);
      setPlaatsen({ blad: punt });
      return;
    }
    if (tr && koppeling) beeld.naarCamera(cameraOpPunt(tr, koppeling, punt, beeld.camera()));
  };

  const begin = () => {
    setFout(null);
    beeld.prikPunt(null);
    setStap({ blad: [], model: [] });
  };
  const stop = () => {
    beeld.prikPunt(null);
    setStap(null);
  };
  const gekozenIssue = issuePunten.find((i) => i.topic.guid === gekozen) ?? null;
  const magIssueMaken = Boolean(extensions?.project_actions.includes("createTopic") && gegevens);

  const merken: Merk[] = [
    ...(stap?.blad.map((p, i) => ({ id: `k${i}`, punt: p, soort: "kalibratie" as const, label: String(i + 1) })) ?? []),
    ...(!stap ? assetMerken : []),
    ...(!stap
      ? issuePunten.map((i) => ({
          id: i.topic.guid,
          punt: i.punt,
          soort: "issue" as const,
          label: i.topic.title.length > LABEL_TEKENS ? `${i.topic.title.slice(0, LABEL_TEKENS)}…` : i.topic.title,
          gekozen: i.topic.guid === gekozen,
        }))
      : []),
    ...(plaatsen && plaatsen !== "kies" ? [{ id: "nieuw", punt: plaatsen.blad, soort: "nieuw" as const }] : []),
    ...(elementPunt && !stap ? [{ id: "selectie", punt: elementPunt, soort: "element" as const }] : []),
  ];

  const groepen = useMemo(() => {
    const per = new Map<string, Tekening[]>();
    if (plannen.length) per.set(t("tekeningen.uit_model"), plannen);
    for (const d of documenten ?? []) {
      per.set(d.map, [...(per.get(d.map) ?? []), { soort: "pdf", sleutel: d.bron.sleutel, naam: d.naam, doc: d }]);
    }
    return [...per];
  }, [documenten, plannen, t]);

  if (!host.documenten && !plannen.length) return <p className="viewer__hint">{t("tekeningen.geen_host")}</p>;

  return (
    <div className="tekeningen">
      <div className="tekeningen__kop">
        <strong>{t("tekeningen.titel")}</strong>
        <span className="tekeningen__staat">{t(`opslag.${opslag.staat}`)}</span>
      </div>
      {fout && <p className="viewer__error">{fout}</p>}
      {opslag.fout && (
        <div className="viewer__error">
          {opslag.fout.melding}{" "}
          {opslag.fout.verouderd && (
            <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => void opslag.herlaad()}>
              {t("opslag.herlaad")}
            </button>
          )}
        </div>
      )}
      {documenten === null && host.documenten && !fout && <p className="viewer__hint">{t("tekeningen.laden")}</p>}
      {documenten?.length === 0 && !plannen.length && <p className="viewer__hint">{t("tekeningen.geen")}</p>}
      <ul className="tekeningen__lijst">
        {groepen.map(([map, docs]) => (
          <li key={map}>
            {map && <span className="oa-sidebar__section-label">{map}</span>}
            <ul>
              {docs.map((d) => {
                const k = d.soort === "model" ? koppelingVanPlan(d.plan, false) : gegevens?.koppelingen[d.sleutel];
                const kt = k ? transform(k.punten) : null;
                return (
                  <li key={d.sleutel}>
                    <button
                      type="button"
                      className="tekeningen__item"
                      aria-pressed={open?.sleutel === d.sleutel}
                      onClick={() => {
                        stop();
                        setOpen(open?.sleutel === d.sleutel ? null : d);
                      }}
                    >
                      <span className="tekeningen__naam">{d.naam}</span>
                      <span className={`tekeningen__label${k ? " tekeningen__label--ok" : ""}`}>
                        {k && kt
                          ? t("tekeningen.gekoppeld", { verdieping: k.verdieping ?? t("tekeningen.peil", { peil: k.hoogte.toFixed(2) }), schaal: schaal(kt) })
                          : t("tekeningen.niet_gekoppeld")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>

      {open && (
        <section className="tekeningen__detail" aria-label={open.naam}>
          <h3>{open.naam}</h3>
          {stap ? (
            <div className="tekeningen__stap">
              <p>{t(`tekeningen.stap_${stap.blad.length > stap.model.length ? "model" : "blad"}`, { nummer: Math.max(stap.blad.length, stap.model.length + 1) })}</p>
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={stop}>
                {t("tekeningen.annuleren")}
              </button>
            </div>
          ) : (
            <>
              {koppeling && tr ? (
                <>
                  <p className="viewer__hint">{t(open.soort === "model" ? "tekeningen.uit_model_hint" : "tekeningen.klik_hint")}</p>
                  <dl className="tekeningen__feiten">
                    <dt>{t("tekeningen.schaal")}</dt>
                    <dd>1:{schaal(tr)}</dd>
                    <dt>{t("tekeningen.draaiing")}</dt>
                    <dd>{draaiing(tr)}°</dd>
                    <dt>{t("tekeningen.hoogte")}</dt>
                    <dd>{koppeling.hoogte.toFixed(2)} m</dd>
                  </dl>
                  {open.soort === "pdf" && (
                    <label className="oa-field">
                      <span className="oa-label">{t("tekeningen.verdieping")}</span>
                      <select
                        className="oa-input"
                        value={koppeling.verdieping ?? ""}
                        onChange={(e) => zetKoppeling(open.sleutel, { ...koppeling, verdieping: e.target.value || null })}
                      >
                        <option value="">{t("tekeningen.geen_verdieping")}</option>
                        {verdiepingen.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="tekeningen__vink">
                    <input
                      type="checkbox"
                      checked={koppeling.in3d}
                      onChange={(e) => zetKoppeling(open.sleutel, { ...koppeling, in3d: e.target.checked })}
                    />
                    {t("tekeningen.in3d")}
                  </label>
                  <label className="tekeningen__vink">
                    <input type="checkbox" checked={assetsAan} onChange={(e) => setAssetsAan(e.target.checked)} />
                    {t("tekeningen.assets_tonen")}
                  </label>
                  {coordinatie && (
                    <>
                      <label className="tekeningen__vink">
                        <input type="checkbox" checked={issuesAan} onChange={(e) => setIssuesAan(e.target.checked)} />
                        {t("tekeningen.issues_tonen", { aantal: issuePunten.length })}
                      </label>
                      {plaatsen === "kies" && (
                        <div className="tekeningen__stap">
                          <p>{t("tekeningen.issue_klik")}</p>
                          <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => setPlaatsen(null)}>
                            {t("tekeningen.annuleren")}
                          </button>
                        </div>
                      )}
                      {plaatsen && plaatsen !== "kies" && (
                        <NieuwIssueOpBlad
                          extensions={extensions}
                          bezig={bezig}
                          onBewaar={(form) => void bewaarIssue(form)}
                          onAnnuleer={() => setPlaatsen(null)}
                        />
                      )}
                      {!plaatsen && magIssueMaken && issuesAan && (
                        <div className="tekeningen__acties">
                          <button type="button" className="oa-btn oa-btn--primary oa-btn--sm" onClick={() => setPlaatsen("kies")}>
                            {t("tekeningen.issue_plaats")}
                          </button>
                        </div>
                      )}
                      {gekozenIssue && !plaatsen && (
                        <IssueKaart
                          topic={gekozenIssue.topic}
                          onOpen={openIssue ? () => openIssue(gekozenIssue.topic.guid) : undefined}
                          onPlekWeg={gekozenIssue.eigen ? () => plekWeg(gekozenIssue.topic.guid) : undefined}
                          onSluit={() => setGekozen(null)}
                        />
                      )}
                    </>
                  )}
                  {open.soort === "pdf" && (
                    <div className="tekeningen__acties">
                      <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={begin}>
                        {t("tekeningen.opnieuw")}
                      </button>
                      <button
                        type="button"
                        className="oa-btn oa-btn--secondary oa-btn--sm"
                        onClick={() => zetKoppeling(open.sleutel, null)}
                      >
                        {t("tekeningen.ontkoppel")}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="viewer__hint">{t("tekeningen.koppel_uitleg")}</p>
                  <button type="button" className="oa-btn oa-btn--primary oa-btn--sm" onClick={begin} disabled={!gegevens}>
                    {t("tekeningen.koppel")}
                  </button>
                </>
              )}
            </>
          )}
          {paginas.totaal > 1 && (
            <div className="tekeningen__acties">
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => void naarPagina(paginas.nummer - 1)}>
                ‹
              </button>
              <span>{t("tekeningen.pagina", paginas)}</span>
              <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={() => void naarPagina(paginas.nummer + 1)}>
                ›
              </button>
            </div>
          )}
        </section>
      )}

      {hoofd &&
        open &&
        createPortal(
          vel ? (
            <Blad
              vel={vel}
              opGerenderd={setGerenderd}
              camera={stap ? null : camera}
              merken={merken}
              opKlik={opKlik}
              opMerk={stap || plaatsen ? undefined : opMerk}
              cursor={stap || koppeling ? "kruis" : "standaard"}
            />
          ) : (
            <p className="viewer__hint blad__laden">{t("tekeningen.laden")}</p>
          ),
          hoofd,
        )}
    </div>
  );
}

function opDitNiveau(asset: Asset, k: Koppeling): boolean {
  return !asset.verdieping || !k.verdieping || asset.verdieping === k.verdieping;
}
