import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { S, updateSettings, useStore } from "../lib/store";
import { isDesktop } from "../lib/persist";
import { copyPrompt } from "./AiTip";
import { openImport } from "./ImportCsv";
import { go, useNav } from "./ui";

/** Every tip Recall can show. Each one appears once, the first time it is relevant. */
const TIPS: Record<string, { title: string; body: ReactNode; action?: [string, () => void] }> = {
  aiCsv: {
    title: "Let AI make your cards",
    body: "Attach your slides to ChatGPT, Claude or Gemini, paste our prompt, and import the Anki CSV it gives you.",
    action: ["Copy prompt", () => void copyPrompt()],
  },
  drag: { title: "Put decks in order", body: <>Drag the <b>⋮⋮</b> handle next to a deck to move it up or down.</> },
  limit: {
    title: "40 new cards a day per deck",
    body: "New cards are spread out so you don't get swamped. Change the number in Settings.",
    action: ["Open Settings", () => go("settings")],
  },
  rate: { title: "Rate yourself honestly", body: <><b>Again</b> if you forgot, <b>Good</b> if you got it. Honest answers make cards come back at the right time.</> },
  keys: { title: "Study faster with the keyboard", body: <>Press <kbd>Space</kbd> to show the answer, then <kbd>1</kbd>–<kbd>4</kbd> to rate. <kbd>Z</kbd> undoes.</> },
  daily: { title: "Come back tomorrow", body: "A few minutes every day beats cramming. Cards you know well will wait longer before they return." },
  math: { title: "Formulas look great", body: <>Write maths in LaTeX between <b>$</b> signs, like <code>$v = 1/(1+i)$</code>. Markdown and HTML work too.</> },
  cloze: { title: "Fill-in-the-blank cards", body: <>Choose <b>Cloze</b>, select a word and press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> to hide it.</> },
  search: { title: "Search like a pro", body: <>Try <code>deck:Name</code>, <code>is:due</code>, <code>is:new</code> or <code>tag:week5</code>. Mix them to narrow down.</> },
  palette: { title: "Jump anywhere", body: <>Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to search cards, decks and actions from any page.</> },
  importMore: { title: "Got more slides?", body: "Import another CSV any time from the Decks page. Duplicate cards are skipped automatically.", action: ["Import CSV", () => openImport({})] },
};
export type TipId = keyof typeof TIPS;

/* ids that pages say are relevant right now, in the order they asked */
const active: string[] = [];
const subs = new Set<() => void>();
let snap = 0;
const ping = () => ((snap++), subs.forEach((f) => f()));

/** Marks a tip as relevant while `when` is true. The host shows at most one at a time. */
export function useTip(id: TipId, when: boolean) {
  useEffect(() => {
    if (!when) return;
    active.push(id);
    ping();
    return () => {
      const i = active.indexOf(id);
      if (i >= 0) active.splice(i, 1);
      ping();
    };
  }, [id, when]);
}

const seen = () => new Set(S.settings.seenTips);
export const resetTips = () => updateSettings({ seenTips: [], tips: true });

const HIDE_KEY = "recall-tip-hidden";
const today = () => new Date().toDateString();
const hiddenToday = () => {
  try {
    return localStorage.getItem(HIDE_KEY) === today();
  } catch {
    return false;
  }
};

/**
 * Shows the first relevant tip that hasn't been seen, after a short pause.
 * `inline` sits in the Decks page and, when nothing new is relevant, keeps a
 * tip of the day there that you can flip through.
 */
export function TipHost({ inline }: { inline?: boolean }) {
  useStore();
  const nav = useNav();
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => snap);
  const s = seen();
  const next = S.settings.tips ? active.find((id) => !s.has(id)) : undefined;
  const [shown, setShown] = useState<string | null>(null);
  const pool = Object.keys(TIPS).filter((id) => keyboardTips() || (id !== "keys" && id !== "palette"));
  const [turn, setTurn] = useState(() => Math.floor(Date.now() / 86_400_000) % pool.length);
  const [hidden, setHidden] = useState(hiddenToday);

  useEffect(() => {
    setShown(null);
    if (!next) return;
    const t = setTimeout(() => setShown(next), 1200);
    return () => clearTimeout(t);
  }, [next]);

  const fresh = shown && shown === next ? shown : null;
  if (!S.settings.tips || (!fresh && (!inline || hidden))) return null;
  const id = fresh ?? pool[turn % pool.length];
  const tip = TIPS[id];
  const dismiss = () => {
    if (fresh) return updateSettings({ seenTips: [...S.settings.seenTips, fresh] });
    try {
      localStorage.setItem(HIDE_KEY, today());
    } catch {
      /* it just comes back next visit */
    }
    setHidden(true);
  };
  return (
    <div className={`tippop ${inline ? "inline" : nav.view === "study" ? "top" : ""}`} role="status">
      <div className="tippop-head">
        <span className="aitip-badge">{fresh ? "Tip" : "Tip of the day"}</span>
        <button className="tippop-x" onClick={dismiss} aria-label={fresh ? "Dismiss tip" : "Hide tips for today"} title={fresh ? "Dismiss" : "Hide for today"}>×</button>
      </div>
      <b className="tippop-title">{tip.title}</b>
      <p>{tip.body}</p>
      <div className="row" style={{ gap: 6, marginTop: 10 }}>
        {tip.action && <button className="btn sm pri" onClick={() => (tip.action![1](), fresh && dismiss())}>{tip.action[0]}</button>}
        {fresh ? <button className="btn sm ghost" onClick={dismiss}>Got it</button> : <button className="btn sm ghost" onClick={() => setTurn(turn + 1)}>Next tip →</button>}
        <button className="linkbtn" style={{ marginLeft: "auto", fontSize: 12 }} onClick={() => updateSettings({ tips: false })}>Turn off tips</button>
      </div>
    </div>
  );
}

export const keyboardTips = () => isDesktop() || matchMedia("(hover: hover) and (pointer: fine)").matches;
