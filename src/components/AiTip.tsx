import { toast } from "../lib/toast";

/** What to paste into ChatGPT, Claude or Gemini along with lecture slides. */
export const AI_PROMPT = `Turn the attached slides into flashcards I can import into Recall CSV (Anki-style).
Reply with a downloadable CSV file only:
- Two columns with a header row: Front,Back
- One fact or idea per card. Front = a short question, Back = a short answer.
- Write formulas in LaTeX between $ signs, e.g. $v = 1/(1+i)$.
- Put any field that contains a comma in double quotes.`;

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(AI_PROMPT);
    toast("Prompt copied. Paste it into your AI chat with your slides.");
  } catch {
    toast("Couldn't copy. Select the prompt text and copy it yourself.", 5000);
  }
}

/** Tip: let an AI turn slides into a CSV, then import it here. */
export function AiTip({ compact }: { compact?: boolean }) {
  return (
    <div className="aitip">
      <div className="aitip-head">
        <span className="aitip-badge">Tip</span>
        <b>Let AI turn your slides into cards</b>
      </div>
      <ol>
        <li>Open ChatGPT, Claude or Gemini and attach your slides or notes (PDF or PowerPoint).</li>
        <li>Paste our prompt and send it. Download the CSV it gives you.</li>
        <li>Upload that CSV here. Each row becomes a card.</li>
      </ol>
      {!compact && <pre className="aitip-prompt">{AI_PROMPT}</pre>}
      <button type="button" className="btn sm pri" onClick={() => void copyPrompt()}>Copy prompt</button>
    </div>
  );
}
