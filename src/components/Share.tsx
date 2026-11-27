import { useEffect, useState } from "react";
import { getSync } from "../lib/cloud/status";
import { toast } from "../lib/toast";
import { deckById } from "../lib/store";
import { Modal, go, openModal } from "./ui";
import type { SharedDeck } from "../lib/cloud/share";

const share = () => import("../lib/cloud/share");
const PENDING = "recall-share";

/** "Share with classmates" for one deck: makes a link they can open to get a copy. */
export function openShareDialog(deckId: number) {
  openModal((close) => (
    <Modal title={`Share "${deckById(deckId)?.name ?? "deck"}"`} onClose={close}>
      <ShareDialog deckId={deckId} close={close} />
    </Modal>
  ));
}

function ShareDialog({ deckId, close }: { deckId: number; close: () => void }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const signedIn = !!getSync().email;

  if (!signedIn)
    return (
      <>
        <p className="psub">Sign in to share decks. Your classmates don't need an account to open the link.</p>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn pri" onClick={() => (close(), go("settings"))}>Go to sign in</button>
        </div>
      </>
    );

  const make = async () => {
    setBusy(true);
    setErr("");
    try {
      setLink(await (await share()).shareDeck(deckId));
    } catch (e) {
      setErr(String((e as Error)?.message || e));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copied");
    } catch {
      toast("Couldn't copy. Select the link and copy it.");
    }
  };
  const send = () => navigator.share?.({ title: "Recall deck", text: "Here's my flashcard deck on Recall:", url: link }).catch(() => {});

  return (
    <>
      <p className="psub">Classmates who open the link get their own copy of this deck and its subdecks. Your study progress stays private.</p>
      {!link ? (
        <>
          {err && <p className="autherr">{err}</p>}
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
            <button className="btn" onClick={close}>Cancel</button>
            <button className="btn pri" disabled={busy} onClick={() => void make()}>{busy ? "Making link…" : "Make a share link"}</button>
          </div>
        </>
      ) : (
        <>
          <input className="input" style={{ marginTop: 12 }} readOnly value={link} onFocus={(e) => e.target.select()} />
          <p className="psub small" style={{ marginTop: 6 }}>Changes you make later aren't sent. Share again to send an updated copy.</p>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}>
            {typeof navigator.share === "function" && <button className="btn" onClick={send}>Send…</button>}
            <button className="btn pri" onClick={() => void copy()}>Copy link</button>
          </div>
        </>
      )}
    </>
  );
}

/** Remembers a ?share= link so it still works after the sign-in screen. */
export function rememberShareLink() {
  try {
    const id = new URLSearchParams(location.search).get("share");
    if (!id) return;
    sessionStorage.setItem(PENDING, id);
    history.replaceState(null, "", location.pathname);
  } catch {
    /* links just won't survive the sign-in screen */
  }
}
export function pendingShare(): string | null {
  try {
    return sessionStorage.getItem(PENDING);
  } catch {
    return null;
  }
}

/** Shows the "add this shared deck?" dialog for a link that was opened. */
export function openSharedDeck(id: string) {
  try {
    sessionStorage.removeItem(PENDING);
  } catch {
    /* ignore */
  }
  openModal((close) => (
    <Modal title="Shared deck" onClose={close}>
      <SharedDeckDialog id={id} close={close} />
    </Modal>
  ));
}

function SharedDeckDialog({ id, close }: { id: string; close: () => void }) {
  const [deck, setDeck] = useState<SharedDeck | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    share().then((m) => m.fetchShare(id)).then(setDeck, (e) => setErr(String((e as Error)?.message || e)));
  }, [id]);

  const add = async () => {
    if (!deck) return;
    const { added, skipped } = (await share()).importShare(deck);
    toast(`Added ${added} card${added === 1 ? "" : "s"} to "${deck.name}"${skipped ? ` · ${skipped} already there` : ""}`, 5000);
    close();
    go("decks");
  };

  if (err) return <><p className="autherr">{err}</p><div className="row" style={{ justifyContent: "flex-end", marginTop: 14 }}><button className="btn" onClick={close}>Close</button></div></>;
  if (!deck) return <p className="psub">Loading the deck…</p>;
  return (
    <>
      <p className="big" style={{ margin: "4px 0" }}>{deck.name}</p>
      <p className="psub">{deck.count.toLocaleString()} card{deck.count === 1 ? "" : "s"} shared with you. You'll get your own copy to study.</p>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
        <button className="btn" onClick={close}>Not now</button>
        <button className="btn pri" onClick={() => void add()}>Add to my decks</button>
      </div>
    </>
  );
}
