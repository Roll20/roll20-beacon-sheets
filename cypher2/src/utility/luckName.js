// What the sheet calls the Luck Pool wherever it shows the name: the panel heading
// and the roll dialog. The contract sets no minimum length, so a
// blank name imports cleanly and would print as a gap. The chat card's builders default
// to the same word.
//
// Trimmed to DECIDE, never to display: whitespace alone reaches a player as the same blank
// gap, while a name with real characters around its padding is the author's own and shows
// as stored. The document is never rewritten. A non-string, which the contract rejects,
// falls back too rather than throwing inside a render.
export const LUCK_FALLBACK = 'Luck'

export const luckDisplayName = (name) =>
  typeof name === 'string' && name.trim() !== '' ? name : LUCK_FALLBACK
