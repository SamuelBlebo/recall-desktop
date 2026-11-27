import { useState, type JSX } from "react";
import { updateSettings } from "../lib/store";
import { loadSampleDecks } from "../lib/sample";
import { toast } from "../lib/toast";
import { isDesktop } from "../lib/persist";
import { newDeckFlow } from "../pages/Decks";
import { openImport } from "./ImportCsv";
import { go } from "./ui";

interface Step {
  title: string;
  text: string;
  art: () => JSX.Element;
}

const STEPS: Step[] = [
  {
    title: "Make a deck for each subject",
    text: "A deck holds the cards for one course or topic. Put subdecks inside it, like UG Courses › MATH 126, and drag the ⋮⋮ handle to put them in order.",
    art: () => (
      <div className="ob-art">
        <div className="ob-row"><span>⋮⋮</span><b>UG Courses</b></div>
        <div className="ob-row ob-sub"><span>⋮⋮</span>MATH 126<em className="n">40</em></div>
        <div className="ob-row ob-sub"><span>⋮⋮</span>ACTU 203<em className="n">12</em></div>
      </div>
    ),
  },
  {
    title: "Add your cards",
    text: "Type a question on the front and the answer on the back. Got many? Import a CSV with Front and Back columns. Formulas in LaTeX work too.",
    art: () => (
      <div className="ob-art">
        <div className="ob-card"><small>Front</small>What is the discount factor v?</div>
        <div className="ob-card"><small>Back</small>v = 1 / (1 + i)</div>
      </div>
    ),
  },
  {
    title: "Study and rate yourself honestly",
    text: "Try to recall the answer, then show it. Tap Again if you forgot, or Hard, Good or Easy. Recall uses your answer to choose when the card comes back.",
    art: () => (
      <div className="ob-art">
        <div className="ob-card big">v = 1 / (1 + i)</div>
        <div className="ob-rate"><span className="g1">Again</span><span className="g2">Hard</span><span className="g3">Good</span><span className="g4">Easy</span></div>
      </div>
    ),
  },
  {
    title: "Come back a little every day",
    text: "Each day Recall shows the cards that are due plus up to 40 new ones per deck. A few minutes daily beats cramming. Your cards sync to every device you sign in on.",
    art: () => (
      <div className="ob-art">
        <div className="ob-days">{Array.from({ length: 21 }, (_, i) => <i key={i} style={{ opacity: [0.2, 0.5, 0.8, 1][(i * 7) % 4] }} />)}</div>
        <p className="psub small" style={{ textAlign: "center", marginTop: 10 }}>Your daily activity shows on the Decks page.</p>
      </div>
    ),
  },
];

/** First-run guide: a few short steps, then a choice of how to start. */
export function Onboarding({ onDone }: { onDone?: () => void }) {
  const [i, setI] = useState(0);
  const last = i === STEPS.length;
  const finish = (then?: () => void) => {
    updateSettings({ onboarded: true });
    onDone?.();
    go("decks");
    then?.();
  };
  const s = STEPS[i];

  return (
    <div className="obpage">
      <div className="obcard card">
        <div className="obtop">
          <div className="logo" style={{ padding: 0 }}><i />recall</div>
          <button className="linkbtn" onClick={() => finish()}>Skip</button>
        </div>
        {!last ? (
          <>
            {s.art()}
            <p className="obstep">Step {i + 1} of {STEPS.length}</p>
            <h2>{s.title}</h2>
            <p className="psub">{s.text}</p>
          </>
        ) : (
          <>
            <p className="obstep">You're ready</p>
            <h2>How do you want to start?</h2>
            <div className="obchoices">
              <button className="obchoice" onClick={() => finish(() => newDeckFlow())}><b>Create my first deck</b><span>Start empty and add your own cards.</span></button>
              <button className="obchoice" onClick={() => finish(() => openImport({}))}><b>Import a CSV</b><span>Bring in cards you already have.</span></button>
              <button className="obchoice" onClick={() => finish(() => toast(`Loaded ${loadSampleDecks()} sample cards`))}><b>Try sample decks</b><span>Explore with ready-made cards first.</span></button>
            </div>
            {!isDesktop() && <p className="psub small" style={{ marginTop: 14 }}>Tip: install Recall from your browser menu to open it like an app, even offline.</p>}
          </>
        )}
        <div className="obfoot">
          <div className="obdots">{Array.from({ length: STEPS.length + 1 }, (_, k) => <i key={k} className={k === i ? "on" : ""} />)}</div>
          <div className="row" style={{ gap: 8 }}>
            {i > 0 && <button className="btn ghost" onClick={() => setI(i - 1)}>Back</button>}
            {!last && <button className="btn pri" onClick={() => setI(i + 1)}>{i === STEPS.length - 1 ? "Finish" : "Next"}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
