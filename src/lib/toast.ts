type Toast = { id: number; text: string; action?: ToastAction };
export type ToastAction = { label: string; run: () => void };
let toasts: Toast[] = [];
const subs = new Set<() => void>();
let seq = 0;

export function toast(text: string, ms = 3200, action?: ToastAction) {
  const t = { id: ++seq, text, action };
  toasts = [...toasts, t];
  subs.forEach((f) => f());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    subs.forEach((f) => f());
  }, ms);
}
export const getToasts = () => toasts;
export function subscribeToasts(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}
