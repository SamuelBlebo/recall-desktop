import { Fragment, useState, type PointerEvent } from "react";
import { useStore, childDecks, deckWithChildren, deckFullName, ensureDeckPath, renameDeck, deleteDeck, toggleCollapsed, reorderDeck, backupNow, S } from "../lib/store";
import { counts } from "../lib/queue";
import { loadSampleDecks } from "../lib/sample";
import { toast } from "../lib/toast";
import { exportDeckCsv } from "../lib/exporter";
import { ActivityPanel } from "../components/charts";
import { openImport } from "../components/ImportCsv";
import { InstallBanner } from "../components/Install";
import { useSync } from "../lib/cloud/status";
import { Icon, Menu, confirmDialog, go, promptDialog, study } from "../components/ui";
import type { Deck } from "../lib/types";
import { NEW, REVIEW } from "../lib/types";
import { TipHost, useTip } from "../components/Tips";
import { openShareDialog } from "../components/Share";

export async function newDeckFlow(parent?: Deck) {
  const prefix = parent ? deckFullName(parent.id) + "::" : "";
  const name = await promptDialog(parent ? `New subdeck in ${parent.name}` : "New deck", "",
    parent ? undefined : 'Tip: use "::" to make a subdeck, e.g. UG Courses::MATH 126');
  if (!name) return;
  ensureDeckPath(prefix + name);
  toast("Deck created");
}

/** Share of a deck's cards (with subdecks) that have graduated to regular reviews. */
function mastery(ids: Set<number>) {
  let total = 0, learned = 0;
  for (const c of S.cards) {
    if (c.suspended || !ids.has(c.deckId)) continue;
    total++;
    if (c.state === REVIEW) learned++;
  }
  return total ? Math.round((learned / total) * 100) : null;
}

function Mastery({ pct }: { pct: number | null }) {
  if (pct == null) return <span className="z">–</span>;
  return (
    <span className="mast" title={`${pct}% of cards learned`}>
      <span className="mbar hidem"><i style={{ width: `${pct}%` }} /></span>{pct}%
    </span>
  );
}

function Status({ due, fresh }: { due: number; fresh: number }) {
  if (due > 0) return <span className={`status ${due >= 30 ? "crit" : "risk"}`}><span>{due} due</span></span>;
  if (fresh > 0) return <span className="status below"><span>New ready</span></span>;
  return <span className="status ok"><span>Caught up</span></span>;
}

interface Drag { id: number; parent: number | null; over: number | null; after: boolean }
type DragProps = { drag: Drag | null; setDrag: (d: Drag | null) => void };

/** Drag handle: works with mouse and touch. A deck can only move among its siblings. */
function Grip({ d, drag, setDrag }: { d: Deck } & DragProps) {
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const tr = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("tr[data-deck]");
    if (!tr || tr.dataset.parent !== String(drag.parent)) return;
    const r = tr.getBoundingClientRect();
    setDrag({ ...drag, over: Number(tr.dataset.deck), after: e.clientY > r.top + r.height / 2 });
  };
  const drop = () => {
    if (drag?.over != null && drag.over !== drag.id) {
      const sibs = childDecks(drag.parent).filter((x) => x.id !== drag.id);
      reorderDeck(drag.id, sibs.findIndex((x) => x.id === drag.over) + (drag.after ? 1 : 0));
    }
    setDrag(null);
  };
  return (
    <span className="grip" aria-label="Drag to reorder" title="Drag to reorder"
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDrag({ id: d.id, parent: d.parentId, over: null, after: false }); }}
      onPointerMove={move} onPointerUp={drop} onPointerCancel={() => setDrag(null)}>⋮⋮</span>
  );
}

function DeckRows({ parent, depth, drag, setDrag }: { parent: number | null; depth: number } & DragProps) {
  return (
    <>
      {childDecks(parent).map((d) => {
        const kids = childDecks(d.id).length > 0;
        const tree = deckWithChildren(d.id);
        const k = counts(tree);
        return (
          <Fragment key={d.id}>
            <tr data-deck={d.id} data-parent={String(d.parentId)}
              className={drag?.id === d.id ? "dragging" : drag?.over === d.id && drag.id !== d.id ? (drag.after ? "drop-after" : "drop-before") : undefined}>
              <td style={{ paddingLeft: `calc(var(--cellx) + ${depth} * var(--indent))` }}>
                <Grip d={d} drag={drag} setDrag={setDrag} />
                {kids ? (
                  <button className="tog" onClick={() => toggleCollapsed(d.id)} aria-label={d.collapsed ? "Expand" : "Collapse"}>{d.collapsed ? "▸" : "▾"}</button>
                ) : <span style={{ display: "inline-block", width: 20 }} />}
                <span className="dk" onClick={() => study(d.id)}>{d.name}</span>
              </td>
              <td className={`num n ${k.newCount ? "" : "z"}`}>{k.newCount}</td>
              <td className={`num l ${k.learn ? "" : "z"}`}>{k.learn}</td>
              <td className={`num d ${k.due ? "" : "z"}`}>{k.due}</td>
              <td className="mcol"><Mastery pct={mastery(tree)} /></td>
              <td className="hidem"><Status due={k.due + k.learn} fresh={k.newCount} /></td>
              <td className="deckacts">
                <div className="row" style={{ justifyContent: "flex-end", flexWrap: "nowrap", gap: 6 }}>
                <button className="btn sm hidem" onClick={() => study(d.id)}>Study</button>
                <Menu items={[
                  ["Add cards here", () => go("add", { addDeck: d.id })],
                  ["Browse cards", () => go("browse", { browseQuery: `deck:${deckFullName(d.id).replace(/ /g, "_")}`, browseSel: null })],
                  ["Share with classmates", () => openShareDialog(d.id)],
                  ["New subdeck", () => newDeckFlow(d)],
                  ["Rename", async () => { const n = await promptDialog("Rename deck", d.name); if (n) renameDeck(d.id, n); }],
                  ["Import CSV into this deck", () => openImport({ deckId: d.id })],
                  ["Export as CSV", () => exportDeckCsv(d.id)],
                  ["Delete", async () => {
                    const n = [...deckWithChildren(d.id)].reduce((a, id) => a + S.cards.filter((c) => c.deckId === id).length, 0);
                    if (await confirmDialog(`Delete "${d.name}"${kids ? " and its subdecks" : ""} with ${n} card${n === 1 ? "" : "s"}? A backup is made first.`, { title: "Delete deck", confirm: "Delete", danger: true })) {
                      await backupNow(true);
                      deleteDeck(d.id);
                      toast("Deck deleted");
                    }
                  }, true],
                ]} />
                </div>
              </td>
            </tr>
            {kids && !d.collapsed && <DeckRows parent={d.id} depth={depth + 1} drag={drag} setDrag={setDrag} />}
          </Fragment>
        );
      })}
    </>
  );
}

export function DecksPage() {
  useStore();
  const sync = useSync();
  const [drag, setDrag] = useState<Drag | null>(null);
  const emptyDeck = S.decks.some((d) => !S.cards.some((c) => c.deckId === d.id)) && S.cards.length < 20;
  const hasSiblings = S.decks.some((d, _, all) => all.some((x) => x !== d && x.parentId === d.parentId));
  const bigDeck = S.decks.some((d) => S.cards.filter((c) => c.deckId === d.id && c.state === NEW).length > S.settings.newPerDeck);
  useTip("aiCsv", S.decks.length > 0 && emptyDeck);
  useTip("limit", bigDeck);
  useTip("drag", hasSiblings);
  useTip("importMore", S.cards.length >= 20 && S.revlog.length >= 30);
  const all = counts(deckWithChildren("all"));
  const date = new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

  if (!S.decks.length)
    return (
      <>
        <div className="phead"><h1>Decks</h1></div>
        <InstallBanner />
        <div className="card empty">
          <div className="big">Welcome to Recall</div>
          <p className="psub" style={{ marginBottom: 20 }}>
            {sync.state === "off" || sync.state === "signedOut"
              ? S.storage === "sqlite" ? "Everything stays on this PC. No internet needed." : "Your cards are saved in this browser."
              : "Your cards are saved to your account and sync to every device you sign in on."}
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <button className="btn pri" onClick={() => newDeckFlow()}>+ Create a deck</button>
            <button className="btn ghost" onClick={() => openImport({})}><Icon name="upload" size={16} />Import CSV</button>
            <button className="btn ghost" onClick={() => { const n = loadSampleDecks(); toast(`Loaded ${n} sample cards`); }}>Load sample decks</button>
          </div>
        </div>
      </>
    );

  return (
    <>
      <div className="phead">
        <h1>Decks</h1>
        <span className="btn ghost" style={{ cursor: "default" }}><Icon name="calendar" size={15} />{date}</span>
        <button className="btn ghost" onClick={() => openImport({})}><Icon name="upload" size={15} />Import CSV</button>
        <button className="btn ghost" onClick={() => newDeckFlow()}>+ New deck</button>
        <button className="btn pri" onClick={() => study("all")}>Study all · {all.newCount + all.learn + all.due}</button>
      </div>
      <InstallBanner />
      <div className="toprow">
        <ActivityPanel />
        <TipHost inline />
      </div>
      <div className="card pad mt" style={{ paddingBottom: 8 }}>
        <p className="ptitle">Your decks</p>
        <p className="psub" style={{ marginBottom: 8 }}>Click a deck to study it. Drag ⋮⋮ to reorder. <span className="n">New</span> · <span className="l">Learning</span> · <span className="d">Due</span></p>
        <table className="decktable">
          <thead><tr><th>Deck</th><th className="num">New</th><th className="num">Learn</th><th className="num">Due</th><th className="mcol">Learned</th><th className="hidem">Status</th><th /></tr></thead>
          <tbody><DeckRows parent={null} depth={0} drag={drag} setDrag={setDrag} /></tbody>
        </table>
      </div>
    </>
  );
}
