/*
 * Layout of a set description. Shared by the set page (which displays it)
 * and the back office (which checks that a translation keeps the same
 * layout): no server import here.
 */

export type Feature = { title: string | null; text: string }

/** Longest first line of a paragraph that still reads as a heading */
export const MAX_TITLE = 70
/** Longest text before the dash of a bullet (French titles are longer) */
const MAX_FEATURE_TITLE = 110

/** "• Authentic details – The trash chute…" → title and text */
export function parseFeature(line: string): Feature {
  const content = line.replace(/^•\s*/, '')
  const match = /^(.+?)\s+[–—-]\s+(.+)$/s.exec(content)
  return match && match[1].length <= MAX_FEATURE_TITLE
    ? { title: match[1], text: match[2] }
    : { title: null, text: content }
}

/**
 * Splits a LEGO.com description: the paragraphs before the bullets, the
 * bullets, then the paragraphs after them (terms, delivery…). No word is
 * dropped.
 */
export function splitDescription(text: string) {
  const intro: string[] = []
  const features: Feature[] = []
  const notes: string[] = []
  // A bullet starts a block of its own, even after a single line break
  for (const raw of text.split(/\n{2,}|\n(?=•)/)) {
    const block = raw.trim()
    if (!block) continue
    if (block.startsWith('•')) features.push(parseFeature(block))
    else if (features.length) notes.push(block)
    else intro.push(block)
  }
  return { intro, features, notes }
}
