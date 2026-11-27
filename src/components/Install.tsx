import { useState } from "react";
import { isDesktop } from "../lib/persist";
import { isIos, isStandalone, promptInstall, useCanInstall } from "../lib/pwa";

const DISMISS = "recall-install-dismissed";
const showable = () => !isDesktop() && import.meta.env.PROD && !isStandalone();

/** How to install on this device: a button where the browser allows it, steps otherwise. */
function HowTo() {
  const canInstall = useCanInstall();
  if (canInstall) return <button className="btn pri" onClick={() => void promptInstall()}>Install Recall CSV</button>;
  if (isIos())
    return <p className="psub small">In Safari, tap the <b>Share</b> button (the square with an arrow), then <b>Add to Home Screen</b>.</p>;
  return <p className="psub small">Open your browser's menu (⋮) and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>;
}

/** Settings card. */
export function InstallCard() {
  if (!showable()) return null;
  return (
    <div className="card pad mt">
      <p className="ptitle" style={{ fontSize: 15 }}>Install the app</p>
      <p className="psub small">Put Recall CSV on your home screen or desktop. It opens full screen like a normal app and works without internet; your changes sync when you're back online.</p>
      <div style={{ marginTop: 8 }}><HowTo /></div>
    </div>
  );
}

/** One-time banner on the Decks page; hidden for good once dismissed. */
export function InstallBanner() {
  const canInstall = useCanInstall();
  const [gone, setGone] = useState(() => {
    try {
      return localStorage.getItem(DISMISS) === "1";
    } catch {
      return false;
    }
  });
  // on desktop browsers only show it when one click installs; phones always get the steps
  const phone = matchMedia("(max-width: 760px)").matches;
  if (!showable() || gone || !(canInstall || phone)) return null;
  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS, "1");
    } catch {
      /* ignore */
    }
    setGone(true);
  };
  return (
    <div className="card pad install-banner">
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="ptitle" style={{ fontSize: 15 }}>Get the Recall CSV app</p>
        <p className="psub small" style={{ marginBottom: 8 }}>Install it to your home screen: full screen, and it works offline.</p>
        <HowTo />
      </div>
      <button className="btn sm ghost" onClick={dismiss} aria-label="Dismiss">✕</button>
    </div>
  );
}
