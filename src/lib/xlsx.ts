import { strFromU8, unzipSync } from "fflate";

/** Reads the first sheet of an Excel .xlsx file into rows of cell text. */
export function readXlsx(buf: ArrayBuffer): string[][] {
  const files = unzipSync(new Uint8Array(buf));
  const xml = (path: string) => (files[path] ? new DOMParser().parseFromString(strFromU8(files[path]), "application/xml") : null);

  // shared strings: a cell with t="s" holds an index into this list
  const shared = [...(xml("xl/sharedStrings.xml")?.getElementsByTagName("si") ?? [])].map((si) =>
    [...si.getElementsByTagName("t")].map((t) => t.textContent ?? "").join(""),
  );

  // the first sheet in the workbook's own order, falling back to sheet1.xml
  let path = "xl/worksheets/sheet1.xml";
  const first = xml("xl/workbook.xml")?.getElementsByTagName("sheet")[0];
  const rid = first?.getAttribute("r:id");
  const rel = rid ? [...(xml("xl/_rels/workbook.xml.rels")?.getElementsByTagName("Relationship") ?? [])].find((r) => r.getAttribute("Id") === rid) : undefined;
  const target = rel?.getAttribute("Target");
  if (target) path = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
  const sheet = xml(path);
  if (!sheet) throw new Error("This Excel file has no sheets.");

  const col = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const rows: string[][] = [];
  for (const row of sheet.getElementsByTagName("row")) {
    const out: string[] = [];
    for (const c of row.getElementsByTagName("c")) {
      const t = c.getAttribute("t");
      const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const text =
        t === "s" ? shared[Number(v)] ?? "" :
        t === "inlineStr" ? [...c.getElementsByTagName("t")].map((x) => x.textContent ?? "").join("") :
        t === "b" ? (v === "1" ? "TRUE" : "FALSE") : v;
      out[col(c.getAttribute("r") ?? "A")] = text;
    }
    rows.push(Array.from(out, (x) => x ?? ""));
  }
  while (rows.length && rows[rows.length - 1].every((x) => !x.trim())) rows.pop();
  return rows;
}

/** Rows as tab-separated text the importer already understands. */
export const rowsToTsv = (rows: string[][]) =>
  rows.map((r) => r.map((x) => (/[\t\n"]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x)).join("\t")).join("\n");
