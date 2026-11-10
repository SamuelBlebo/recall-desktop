import { useSyncExternalStore } from "react";
import { isDesktop } from "./persist";
import { toast } from "./toast";

/*
 * Installable web app: registers the service worker (src/sw.js), offers "Update" when a new
 * version has downloaded, and keeps the browser's install prompt so Settings can show it.
 * None of this runs in the desktop app or the dev server.
 */

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
const subs = new Set<() => void>();
const changed = () => subs.forEach((f) => f());

export const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Whether the browser can show its own install dialog right now (Chrome, Edge, Android). */
export const useCanInstall = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => !!deferred);

export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  changed();
  await e.prompt();
  return (await e.userChoice).outcome === "accepted";
}

function offerUpdate(worker: ServiceWorker) {
  toast("A new version of Recall is ready.", 60_000, { label: "Update", run: () => worker.postMessage("skipWaiting") });
}

export function setupPwa() {
  if (isDesktop() || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    changed();
  });
  addEventListener("appinstalled", () => {
    deferred = null;
    changed();
    toast("Recall is installed. Open it from your home screen.");
  });

  // when the new version takes over, reload once so the page matches it
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) offerUpdate(w);
        });
      });
      // installed apps can stay open for days, so look for updates now and then
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    } catch (e) {
      console.error("Service worker registration failed", e);
    }
  });
}
