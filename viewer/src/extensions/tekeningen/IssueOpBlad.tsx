import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Extensions, Topic } from "../../model/bcf";
import type { IssueForm } from "../../model/issues";

/** The form for an issue put on the drawing: where it lies is known, the rest is asked here. */
export function NieuwIssueOpBlad({
  extensions,
  bezig,
  onBewaar,
  onAnnuleer,
}: {
  extensions: Extensions | null;
  bezig: boolean;
  onBewaar(form: IssueForm): void;
  onAnnuleer(): void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<IssueForm>({ title: "", topic_type: extensions?.topic_type[0] ?? null });
  return (
    <form
      className="tekeningen__issue"
      onSubmit={(e) => {
        e.preventDefault();
        if (form.title.trim()) onBewaar(form);
      }}
    >
      <strong>{t("tekeningen.issue_nieuw")}</strong>
      <label className="oa-field">
        <span className="oa-label">{t("titel_veld")}</span>
        <input className="oa-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
      </label>
      {(extensions?.topic_type.length ?? 0) > 0 && (
        <label className="oa-field">
          <span className="oa-label">{t("soort")}</span>
          <select className="oa-input" value={form.topic_type ?? ""} onChange={(e) => setForm({ ...form, topic_type: e.target.value })}>
            {extensions?.topic_type.map((soort) => (
              <option key={soort} value={soort}>
                {soort}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="oa-field">
        <span className="oa-label">{t("beschrijving")}</span>
        <textarea
          className="oa-input"
          rows={3}
          value={form.description ?? ""}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </label>
      <div className="tekeningen__acties">
        <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={onAnnuleer} disabled={bezig}>
          {t("annuleren")}
        </button>
        <button type="submit" className="oa-btn oa-btn--primary oa-btn--sm" disabled={bezig || !form.title.trim()}>
          {t("opslaan")}
        </button>
      </div>
    </form>
  );
}

/** The issue of the chosen pin, in short; the whole issue opens in the tab of the issues. */
export function IssueKaart({
  topic,
  onOpen,
  onPlekWeg,
  onSluit,
}: {
  topic: Topic;
  onOpen?: () => void;
  /** Only for an issue with a place of its own on the drawing. */
  onPlekWeg?: () => void;
  onSluit(): void;
}) {
  const { t } = useTranslation();
  return (
    <section className="tekeningen__issue" aria-label={topic.title}>
      <strong>{topic.title}</strong>
      <span className="tekeningen__issue-meta">
        {topic.topic_status && <span className="oa-badge oa-badge--neutral">{topic.topic_status}</span>}
        {topic.topic_type && <span>{topic.topic_type}</span>}
        {topic.assigned_to && <span>{topic.assigned_to}</span>}
      </span>
      {topic.description && <p>{topic.description}</p>}
      <div className="tekeningen__acties">
        {onOpen && (
          <button type="button" className="oa-btn oa-btn--primary oa-btn--sm" onClick={onOpen}>
            {t("tekeningen.issue_open")}
          </button>
        )}
        {onPlekWeg && (
          <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={onPlekWeg}>
            {t("tekeningen.issue_plek_weg")}
          </button>
        )}
        <button type="button" className="oa-btn oa-btn--secondary oa-btn--sm" onClick={onSluit}>
          {t("tekeningen.issue_sluit")}
        </button>
      </div>
    </section>
  );
}
