import { useState } from "react";
import { updateSettings } from "../lib/store";
import { loadSampleDecks } from "../lib/sample";
import { toast } from "../lib/toast";
import { isDesktop } from "../lib/persist";
import { newDeckFlow } from "../pages/Decks";
import { openImport } from "./ImportCsv";
import { go } from "./ui";
import { AiTip } from "./AiTip";

/** The four steps of using Recall CSV, shown as one picture. */
const FLOW: { icon: string; title: string; text: string; hot?: boolean }[] = [
  { icon: "M4 6h16M4 12h16M4 18h10", title: "Make a deck", text: "One per subject. Add subdecks inside." },
  { icon: "M12 16V4M7 9l5-5 5 5M5 20h14", title: "Add cards", text: "Type them, or upload a CSV.", hot: true },
  { icon: "M5 4h14v16H5zM9 9h6M9 13h4", title: "Study", text: "Recall it, then rate Again to Easy." },
  { icon: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4", title: "Come back daily", text: "Due cards return at the right time." },
];

function Infographic() {
  return (
    <div className="ig">
      {FLOW.map((f, i) => (
        <div key={f.title} className={`ig-step ${f.hot ? "hot" : ""}`}>
          <div className="ig-ico">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={f.icon} /></svg>
            <span>{i + 1}</span>
          </div>
          <b>{f.title}</b>
          <p>{f.text}</p>
          {f.hot && <em>CSV</em>}
        </div>
      ))}
    </div>
  );
}

/** First-run guide: how it works, a few tips, then a choice of how to start. */
const SCREENS = 3;

export function Onboarding({ onDone }: { onDone?: () => void }) {
  const [i, setI] = useState(0);
  const finish = (then?: () => void) => {
    updateSettings({ onboarded: true });
    onDone?.();
    go("decks");
    then?.();
  };

  return (
    <div className="obpage">
      <div className="obcard card">
        <div className="obtop">
          <div className="logo" style={{ padding: 0 }}><i />recall<em>csv</em></div>
          <button className="linkbtn" onClick={() => finish()}>Skip</button>
        </div>
        {i === 0 ? (
          <>
            <p className="obstep">How it works</p>
            <h2>Learn it once. Remember it for good.</h2>
            <Infographic />
            <p className="psub small" style={{ marginTop: 12 }}>A few minutes a day is enough. Your cards sync to every device you sign in on.</p>
          </>
        ) : i === 1 ? (
          <>
            <p className="obstep">Tips</p>
            <h2>Make cards in minutes, not hours.</h2>
            <AiTip />
            <ul className="obtips">
              <li><b>Drag ⋮⋮</b> to reorder decks and subdecks.</li>
              <li>Each deck shows up to <b>40 new cards</b> a day. Change it in Settings.</li>
              {!isDesktop() && <li><b>Install it</b> from your browser menu to open it like an app, even offline.</li>}
            </ul>
          </>
        ) : (
          <>
            <p className="obstep">Get started</p>
            <h2>Already have notes? Upload a CSV.</h2>
            <p className="psub">Make a sheet with a <b>Front</b> and a <b>Back</b> column, save it as CSV, and Recall CSV turns every row into a card.</p>
            <div className="ig-csv">
              <div><b>Front</b><b>Back</b></div>
              <div><span>Discount factor v</span><span>1 / (1 + i)</span></div>
              <div><span>Capital of Ghana</span><span>Accra</span></div>
            </div>
            <div className="obchoices">
              <button className="obchoice hot" onClick={() => finish(() => openImport({}))}><b>Upload a CSV</b><span>Made by AI, or from Excel or Google Sheets (File → Download → CSV).</span></button>
              <button className="obchoice" onClick={() => finish(() => newDeckFlow())}><b>Create a deck and type cards</b><span>Start empty and add your own.</span></button>
              <button className="obchoice" onClick={() => finish(() => toast(`Loaded ${loadSampleDecks()} sample cards`))}><b>Try sample decks</b><span>Look around with ready-made cards first.</span></button>
            </div>
          </>
        )}
        <div className="obfoot">
          <div className="obdots">{Array.from({ length: SCREENS }, (_, k) => <i key={k} className={k === i ? "on" : ""} />)}</div>
          <div className="row" style={{ gap: 8 }}>
            {i > 0 && <button className="btn ghost" onClick={() => setI(i - 1)}>Back</button>}
            {i < SCREENS - 1 && <button className="btn pri" onClick={() => setI(i + 1)}>Next</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
