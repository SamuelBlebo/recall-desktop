import { useRef, type CSSProperties, type Ref } from "react";
import { toast } from "../lib/toast";

/*
 * Card text with pictures. Pictures are stored in the text as <img src="data:…"> so they sync
 * like any other text, but the box shows a short [image 1] token instead of the long data.
 */
const IMG = /<img\b[^>]*\bsrc\s*=\s*"(data:image\/[^"]+)"[^>]*>/gi;
const TOKEN = /\[image (\d+)\]/g;

function split(value: string) {
  const imgs: string[] = [];
  const display = value.replace(IMG, (m) => (imgs.push(m), `[image ${imgs.length}]`));
  return { display, imgs };
}
const join = (display: string, imgs: string[]) => display.replace(TOKEN, (_, n: string) => imgs[Number(n) - 1] ?? "");

/** Shrinks a photo or screenshot to a JPEG small enough to sync quickly. */
async function compress(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  for (const [max, q] of [[1000, 0.78], [800, 0.7], [600, 0.6]] as const) {
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; // transparent screenshots get a white background
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 350_000 || max === 600) return url;
  }
  throw new Error("unreachable");
}

/** Sets a textarea's text the way typing would, so React's onChange runs. */
export function typeInto(el: HTMLTextAreaElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export function CardField({ value, onChange, placeholder, style, ref }: {
  value: string; onChange: (v: string) => void; placeholder?: string; style?: CSSProperties; ref?: Ref<HTMLTextAreaElement>;
}) {
  const box = useRef<HTMLTextAreaElement | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { display, imgs } = split(value);

  const insert = async (f: Blob) => {
    try {
      const tag = `<img src="${await compress(f)}">`;
      const el = box.current;
      const at = el ? [el.selectionStart, el.selectionEnd] : [display.length, display.length];
      const all = [...imgs, tag];
      const token = `[image ${all.length}]`;
      onChange(join(display.slice(0, at[0]) + token + display.slice(at[1]), all));
    } catch {
      toast("Couldn't read that picture. Try a PNG or JPEG.");
    }
  };

  return (
    <div className="cardfield">
      <textarea
        ref={(el) => {
          box.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        className="input" style={style} placeholder={placeholder} value={display}
        onChange={(e) => onChange(join(e.target.value, imgs))}
        onPaste={(e) => {
          const pic = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"))?.getAsFile();
          if (pic) (e.preventDefault(), void insert(pic));
        }}
      />
      <button type="button" className="picbtn" title="Add a picture (or paste one)" onClick={() => file.current?.click()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01" /></svg>
        Picture
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void insert(f);
        e.target.value = "";
      }} />
    </div>
  );
}
