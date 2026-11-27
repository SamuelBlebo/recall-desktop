import { collection, doc, getDoc, getDocs, serverTimestamp, writeBatch } from "firebase/firestore";
import { fb } from "./firebase";
import { S, addNotes, deckById, deckFullName, deckWithChildren, ensureDeckPath, type NewNote } from "../store";
import type { NoteKind } from "../types";

/*
 * Shared decks live outside anyone's account at shares/{id}: a small header doc plus the
 * notes as JSON split into parts/{n} (Firestore docs max out at 1 MB, pictures make notes big).
 * Anyone with the link can read a share; only the person who made it can create or delete it.
 */
export const SHARE_ORIGIN = "https://recall.digitalprimegh.com";
const PART = 700_000;

interface SharedNote { kind: NoteKind; front: string; back: string; tags: string[]; deck: string }
export interface SharedDeck { id: string; name: string; count: number; notes: SharedNote[] }

/** Uploads a copy of a deck (with its subdecks) and returns the link to send. */
export async function shareDeck(deckId: number): Promise<string> {
  const { db, auth } = fb();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in to share decks.");
  const root = deckById(deckId);
  if (!root) throw new Error("That deck no longer exists.");

  const tree = deckWithChildren(deckId);
  const prefix = deckFullName(deckId);
  const seen = new Set<number>();
  const notes: SharedNote[] = [];
  for (const c of S.cards) {
    if (!tree.has(c.deckId) || seen.has(c.noteId)) continue;
    const n = S.notes.get(c.noteId);
    if (!n) continue;
    seen.add(n.id);
    // where the note sits below the shared deck, e.g. "Week 3" for UG Courses::MATH 126::Week 3
    const deck = deckFullName(c.deckId).slice(prefix.length).replace(/^::/, "");
    notes.push({ kind: n.kind, front: n.front, back: n.back, tags: n.tags, deck });
  }
  if (!notes.length) throw new Error("This deck has no cards to share yet.");

  const json = JSON.stringify(notes);
  const parts = Math.ceil(json.length / PART);
  if (parts > 400) throw new Error("This deck is too big to share. Try sharing a subdeck.");
  const ref = doc(collection(db, "shares"));
  const batch = writeBatch(db);
  batch.set(ref, { name: root.name, owner: uid, count: notes.length, parts, v: 1, created: serverTimestamp() });
  for (let i = 0; i < parts; i++) batch.set(doc(ref, "parts", String(i)), { i, data: json.slice(i * PART, (i + 1) * PART) });
  await batch.commit();
  return `${SHARE_ORIGIN}/?share=${ref.id}`;
}

/** Downloads a shared deck from its id. */
export async function fetchShare(id: string): Promise<SharedDeck> {
  const { db } = fb();
  const head = await getDoc(doc(db, "shares", id));
  if (!head.exists()) throw new Error("This shared deck was removed or the link is wrong.");
  const h = head.data();
  const parts = await getDocs(collection(db, "shares", id, "parts"));
  const json = parts.docs.map((d) => d.data()).sort((a, b) => a.i - b.i).map((d) => d.data as string).join("");
  return { id, name: String(h.name), count: Number(h.count), notes: JSON.parse(json) as SharedNote[] };
}

/** Adds a shared deck to this collection. Cards whose front is already in that deck are skipped. */
export function importShare(share: SharedDeck): { added: number; skipped: number } {
  const rootId = ensureDeckPath(share.name);
  const have = new Set<string>();
  const tree = deckWithChildren(rootId);
  for (const c of S.cards) if (tree.has(c.deckId)) have.add(S.notes.get(c.noteId)?.front.trim().toLowerCase() ?? "");
  const items: NewNote[] = [];
  let skipped = 0;
  for (const n of share.notes) {
    const key = n.front.trim().toLowerCase();
    if (have.has(key)) {
      skipped++;
      continue;
    }
    have.add(key);
    items.push({ kind: n.kind, front: n.front, back: n.back, tags: n.tags, deckId: n.deck ? ensureDeckPath(`${share.name}::${n.deck}`) : rootId });
  }
  if (items.length) addNotes(items);
  return { added: items.length, skipped };
}
