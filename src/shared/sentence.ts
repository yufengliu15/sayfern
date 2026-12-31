// Finding the sentence around a word or correction, for the review list, Anki cards and the renderer.

/** Abbreviations that a capitalised word follows ("Dr. Smith", "EE. UU.", "ул. Ленина"). */
const ABBREVIATIONS = new Set("mr mrs ms dr prof st vs sr sra srta dra ud uds ee mm mme hr fr nr str bzw sig dott ул им проф tp ths".split(" "));

/** Does the "." at `i` (or the quote or bracket closing right after one) end a sentence? */
function fullStopAt(text: string, i: number): boolean {
  let dot = i;
  while (/["”»’')\]]/.test(text[dot] ?? "")) dot--;
  if (text[dot] !== ".") return false;
  // Not in "3.5" or "e.g.", nor when the sentence goes on ("etc. and", "Nr. 5").
  const next = /^\s+(\S)/.exec(text.slice(i + 1, i + 20))?.[1];
  if (!next || /[\p{Ll}\d]/u.test(next)) return false;
  const word = /[\p{L}\p{M}\d]*$/u.exec(text.slice(Math.max(0, dot - 20), dot))![0];
  // Initials and "z. B.", ordinals ("3. Mai"), abbreviations.
  return !/^(?:[\p{Script=Latin}\p{Script=Cyrillic}]|\d{1,2})$/u.test(word) && !ABBREVIATIONS.has(word.toLowerCase());
}

/** Sentence around a character offset: split on CJK, latin and cyrillic terminators and newlines. */
export function sentenceAt(text: string, offset: number): string {
  const isEnd = (i: number) => /[。！？!?\n]/.test(text[i]) || fullStopAt(text, i);
  let a = offset;
  while (a > 0 && !isEnd(a - 1)) a--;
  let b = offset;
  while (b < text.length && !isEnd(b)) b++;
  if (b < text.length && text[b] !== "\n") b++; // keep the terminator
  return text.slice(a, b).trim();
}
