// End-of-session summary: corrections, grammar observed, new words, Anki targets.
import { useEffect, useRef, useState } from "react";
import type { EndSummary } from "../../../shared/api";
import { MASTERY, type ChatMessage, type Correction, type Language } from "../../../shared/records";
import { errorText } from "../api";
import { copyShareCard, saveShareCard, type ShareCard } from "../lib/shareCard";
import { FernPlant } from "./FernPlant";
import type { ModelRef } from "../../../shared/types";
import { cls, fmtDuration, fontOf, STATE_CLASS, STATE_LABEL } from "../lib/format";
import { CorrectionCard } from "./CorrectionCard";
import { Icon } from "./icons";
import { intlLocale, langName, t, tn } from "../i18n";

export interface EndSessionSheetProps {
  summary: EndSummary;
  language: Language;
  messages: ChatMessage[];
  model?: ModelRef;
  onCorrectionUpdate(c: Correction): void;
  onOpenGrammar(id: string): void;
  onClose(): void;
  onDone(): void;
}

export function EndSessionSheet({ summary, language, messages, model, onCorrectionUpdate, onOpenGrammar, onClose, onDone }: EndSessionSheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const textOf = (id: string) => messages.find((m) => m.id === id)?.text;
  const grammarById = Object.fromEntries(summary.grammar.map((g) => [g.summary.point.id, g.summary]));
  const used = summary.targets.filter((x) => x.status === "used");
  const L = fontOf(language);
  const fresh = summary.patternsOwn.length;
  const [shared, setShared] = useState<{ ok: boolean; text: string } | null>(null);
  const [sharing, setSharing] = useState(false);

  // The win card as an image: this session's wins and the fern, with nothing the learner wrote.
  const shareCard = (): ShareCard => ({
    title: t("{language} practice with Sayfern", { language: langName(language) }),
    date: new Date(summary.session.endedAt ?? summary.session.updatedAt).toLocaleDateString(intlLocale(), { month: "short", day: "numeric", year: "numeric" }),
    stats: [
      ...(fresh > 0 ? [{ n: String(fresh), label: tn(fresh, "new pattern on my own", "new patterns on my own") }] : []),
      { n: String(summary.newWords.length), label: tn(summary.newWords.length, "word used for the first time", "words used for the first time") },
      { n: fmtDuration(summary.session.activeMs), label: t("of practice") },
      ...(fresh > 0 ? [] : [{ n: String(summary.grammar.length), label: tn(summary.grammar.length, "pattern used", "patterns used") }]),
    ],
    patterns: summary.patternsOwn.map((p) => p.pattern || p.name),
    leaves: summary.fern.own,
    fresh,
    leavesLabel: tn(summary.fern.own, "{count} leaf on my fern", "{count} leaves on my fern"),
  });
  const share = async (how: "copy" | "save") => {
    setSharing(true);
    try {
      if (how === "copy") await copyShareCard(shareCard());
      else await saveShareCard(shareCard(), `sayfern-${language}-${new Date().toISOString().slice(0, 10)}.png`);
      setShared({ ok: true, text: how === "copy" ? t("Image copied") : t("Image saved") });
    } catch (e) {
      setShared({ ok: false, text: t("Couldn't make the image: {error}", { error: errorText(e) }) });
    } finally {
      setSharing(false);
    }
  };

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      // In a correction's form, Escape only leaves that form.
      if (e.key === "Escape" && !(e.target as HTMLElement).matches("form input")) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay sheet-overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="end-title" tabIndex={-1} ref={ref}>
        <header className="sheet-h">
          <div>
            <div className="eyebrow">{t("Session wrap-up · {duration} active", { duration: fmtDuration(summary.session.activeMs) })}</div>
            <h2 id="end-title">{t("Nicely done. Here's what stood out.")}</h2>
          </div>
          <button className="iconb" onClick={onClose} aria-label={t("Close summary")}>
            <Icon name="x" />
          </button>
        </header>

        <section className="win" aria-label={t("Your fern")}>
          <FernPlant own={summary.fern.own} fresh={fresh} dark height={124} label={tn(summary.fern.own, "{count} leaf", "{count} leaves")} />
          <div className="win-t">
            <div className="eyebrow">{t("Your fern")}</div>
            <h3>{fresh > 0 ? tn(fresh, "{count} new leaf on your fern", "{count} new leaves on your fern") : tn(summary.fern.own, "{count} leaf", "{count} leaves")}</h3>
            {fresh > 0 ? (
              <div className="win-chips">
                {summary.patternsOwn.slice(0, 4).map((p) => (
                  <button key={p.id} className={cls("win-chip", L)} title={p.name} onClick={() => onOpenGrammar(p.id)}>
                    {p.pattern || p.name}
                  </button>
                ))}
              </div>
            ) : (
              <p>
                {summary.fern.next
                  ? t("Closest to a new leaf: {pattern} ({uses} of {total} uses)", { pattern: summary.fern.next.pattern, uses: Math.min(summary.fern.next.uses, MASTERY.uses), total: MASTERY.uses })
                  : t("A leaf grows for each pattern you use on your own.")}
              </p>
            )}
          </div>
          <div className="win-a">
            <button className="btn btn-light" disabled={sharing} onClick={() => void share("copy")}>
              <Icon name="copy" size={15} /> {t("Copy image")}
            </button>
            <button className="btn btn-ghost" disabled={sharing} onClick={() => void share("save")}>
              <Icon name="download" size={15} /> {t("Save image")}
            </button>
            {shared && (
              <span className={cls("win-note", !shared.ok && "bad")} role="status">
                {shared.text}
              </span>
            )}
          </div>
        </section>

        <div className="sheet-stats">
          <Stat n={summary.corrections.length} label={tn(summary.corrections.length, "thing to fix", "things to fix")} />
          <Stat n={summary.grammar.length} label={tn(summary.grammar.length, "pattern used", "patterns used")} />
          <Stat n={summary.newWords.length} label={tn(summary.newWords.length, "new word used", "new words used")} />
          <Stat n={used.length} label={tn(summary.targets.length, "of {count} Anki word", "of {count} Anki words")} />
        </div>

        <div className="sheet-body">
          {summary.corrections.length > 0 && (
            <section>
              <h3 className="sheet-sec">{t("Corrections")}</h3>
              <div className="stack">
                {summary.corrections.map((c) => (
                  <CorrectionCard
                    key={c.id}
                    variant="sheet"
                    correction={c}
                    language={language}
                    messageText={textOf(c.messageId)}
                    grammar={c.grammarId ? grammarById[c.grammarId] : undefined}
                    model={model}
                    onUpdate={onCorrectionUpdate}
                    onOpenGrammar={onOpenGrammar}
                  />
                ))}
              </div>
            </section>
          )}

          {summary.grammar.length > 0 && (
            <section>
              <h3 className="sheet-sec">{t("Grammar you used")}</h3>
              <ul className="glist">
                {summary.grammar.map(({ summary: g, observations }) => {
                  const ok = observations.filter((o) => o.verdict === "correct").length;
                  const bad = observations.filter((o) => o.verdict === "incorrect").length;
                  return (
                    <li key={g.point.id}>
                      <button className="glist-row" onClick={() => onOpenGrammar(g.point.id)}>
                        <span className={cls("gp", L)}>{g.point.pattern}</span>
                        <span className="gname">{g.point.name}</span>
                        <span className="dots" aria-label={t("{ok} correct, {bad} incorrect this session", { ok, bad })}>
                          {observations.map((o) => (
                            <i key={o.id} className={o.verdict === "correct" ? "f" : o.verdict === "incorrect" ? "x" : ""} />
                          ))}
                        </span>
                        <span className={STATE_CLASS[g.state]}>{t(STATE_LABEL[g.state])}</span>
                        <Icon name="chevR" size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="sheet-cols">
            <section>
              <h3 className="sheet-sec">{t("First time you used")}</h3>
              {summary.newWords.length === 0 ? (
                <p className="muted small">{t("No new words this time. That's fine: repetition counts too.")}</p>
              ) : (
                <div className="wchips">
                  {summary.newWords.map((w) => (
                    <span key={w.word} className="wchip" title={w.firstSentence}>
                      <span className={L}>{w.word}</span>
                    </span>
                  ))}
                </div>
              )}
            </section>
            <section>
              <h3 className="sheet-sec">{t("Anki words")}</h3>
              {summary.targets.length === 0 ? (
                <p className="muted small">{t("Connect Anki to weave your review words into sessions.")}</p>
              ) : (
                <div className="wchips">
                  {summary.targets.map((target) => (
                    <span key={target.word} className={cls("wchip", target.status === "used" && "used")} title={target.meaning}>
                      {target.status === "used" && <Icon name="check" size={12} stroke={2.6} />}
                      <span className={L}>{target.word}</span>
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        <footer className="sheet-f">
          <span className="muted small">{t("Everything here is saved to your Progress and Grammar pages.")}</span>
          <button className="btn" onClick={onClose}>
            {t("Keep talking")}
          </button>
          <button className="btn btn-p" onClick={onDone}>
            {t("Back to Today")} <Icon name="arrow" size={16} stroke={2} />
          </button>
        </footer>
      </div>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="sstat">
      <b>{n}</b>
      <span>{label}</span>
    </div>
  );
}
