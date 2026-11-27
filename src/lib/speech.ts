import { S } from "./store";

/** Read-aloud with the device's built-in voices (no internet or account needed). */
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function voices(): SpeechSynthesisVoice[] {
  return canSpeak() ? speechSynthesis.getVoices().slice().sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name)) : [];
}

/** The words a card face shows: maths as its spoken form, cloze gaps as "blank", no markup. */
export function spokenText(html: string): string {
  const el = document.createElement("div");
  el.innerHTML = html;
  el.querySelectorAll(".katex-html").forEach((n) => n.remove());
  el.querySelectorAll("annotation").forEach((n) => n.remove());
  el.querySelectorAll("br, hr, p, div, li, tr").forEach((n) => n.append(" "));
  return (el.textContent ?? "").replace(/\[?\s*(…|\.\.\.)\s*\]?/g, " blank ").replace(/\s+/g, " ").trim();
}

export function speak(text: string) {
  if (!canSpeak() || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = voices().find((x) => x.name === S.settings.voice);
  if (v) (u.voice = v), (u.lang = v.lang);
  u.rate = 0.95;
  speechSynthesis.speak(u);
}

export const stopSpeaking = () => {
  if (canSpeak()) speechSynthesis.cancel();
};
