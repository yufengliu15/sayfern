// The session win card as an image (PNG) the learner can copy or save. Built as a self-contained SVG
// (no external fonts or images, so the canvas is not tainted), then drawn on a canvas.
import { FERN_BOX, fernSvg } from "../../../shared/fern";

export interface ShareCard {
  /** "Chinese practice with Sayfern" */
  title: string;
  /** "Nov 9, 2026" */
  date: string;
  /** Up to three lines, each a big number and its label. */
  stats: { n: string; label: string }[];
  /** Patterns that became "on your own" in this session. */
  patterns: string[];
  /** Leaves on the fern, and how many are new. */
  leaves: number;
  fresh: number;
  /** "37 leaves on my fern" */
  leavesLabel: string;
}

const W = 1200;
const H = 630;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (s: string, max: number) => ([...s].length > max ? `${[...s].slice(0, max - 1).join("")}…` : s);

function cssVar(name: string, fallback: string): string {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  } catch {
    return fallback;
  }
}

export function shareCardSvg(card: ShareCard): string {
  const forest = cssVar("--forest", "#173e35");
  const ink = cssVar("--side-ink", "#f1ece0");
  const accent = cssVar("--side-accent", "#a9c8b2");
  const mid = cssVar("--fern-mid", "#93b39c");
  const serif = "Georgia, 'Times New Roman', 'Songti SC', 'Hiragino Mincho ProN', serif";
  const sans = "-apple-system, 'Segoe UI', 'PingFang SC', 'Hiragino Sans', 'Noto Sans CJK SC', sans-serif";
  const stats = card.stats.slice(0, 3);
  const rows = stats
    .map((s, i) => {
      const y = 238 + i * 112;
      return `<text x="80" y="${y}" font-family="${serif}" font-size="68" fill="${ink}">${esc(s.n)}</text><text x="80" y="${y + 38}" font-family="${sans}" font-size="24" fill="${accent}">${esc(clip(s.label, 46))}</text>`;
    })
    .join("");
  const patterns = card.patterns.length
    ? `<text x="80" y="${H - 56}" font-family="${sans}" font-size="24" fill="${ink}">${esc(clip(card.patterns.slice(0, 3).join("  ·  "), 56))}</text>`
    : "";
  const scale = 2.7;
  const fernX = W - 80 - FERN_BOX.width * scale;
  const fernY = 70;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${forest}"/>`,
    `<text x="80" y="104" font-family="${sans}" font-size="24" letter-spacing="3" fill="${accent}">${esc(clip(card.title.toUpperCase(), 44))}</text>`,
    `<text x="80" y="140" font-family="${sans}" font-size="22" fill="${mid}">${esc(card.date)}</text>`,
    rows,
    patterns,
    `<g transform="translate(${fernX} ${fernY}) scale(${scale})">${fernSvg(card.leaves, card.fresh, { stem: mid, leaf: mid, fresh: ink })}</g>`,
    `<text x="${fernX + (FERN_BOX.width * scale) / 2}" y="${H - 56}" text-anchor="middle" font-family="${sans}" font-size="24" fill="${accent}">${esc(card.leavesLabel)}</text>`,
    `</svg>`,
  ].join("");
}

/** The card as a PNG. */
export async function shareCardPng(card: ShareCard): Promise<Blob> {
  const svg = shareCardSvg(card);
  const img = new Image();
  img.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("The image could not be drawn."));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The image could not be drawn.");
  ctx.drawImage(img, 0, 0, W, H);
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The image could not be drawn."))), "image/png"));
}

export async function copyShareCard(card: ShareCard): Promise<void> {
  const png = await shareCardPng(card);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

export async function saveShareCard(card: ShareCard, fileName: string): Promise<void> {
  const png = await shareCardPng(card);
  const url = URL.createObjectURL(png);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
