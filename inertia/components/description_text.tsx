type Feature = { title: string | null; text: string }

/** Longest text before a dash that still reads as a title */
const MAX_TITLE = 70

/** "• Authentic details – The trash chute…" → title and text */
function parseFeature(line: string): Feature {
  const content = line.replace(/^•\s*/, '')
  const match = /^(.+?)\s+[–—-]\s+(.+)$/s.exec(content)
  return match && match[1].length <= MAX_TITLE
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

/** Long enough to fill two columns */
const isLong = (blocks: string[]) => blocks.join('').length > 350

/** A paragraph; a short first line on its own is its heading */
function Paragraph({ block, lang }: { block: string; lang?: string }) {
  const [first, ...rest] = block.split('\n')
  if (rest.length && first.length <= MAX_TITLE && !/[.!?…]$/.test(first)) {
    return (
      <p lang={lang}>
        <strong>{first}</strong>
        {rest.join('\n')}
      </p>
    )
  }
  return <p lang={lang}>{block}</p>
}

/** Description of a set: introduction, then the highlights in a grid */
export default function DescriptionText({ text, lang }: { text: string; lang?: string }) {
  const { intro, features, notes } = splitDescription(text)

  return (
    <div className="description">
      {intro.length > 0 && (
        <div className={isLong(intro) ? 'description__columns' : 'description__short'}>
          {intro.map((block, index) => (
            <Paragraph key={index} block={block} lang={lang} />
          ))}
        </div>
      )}
      {features.length > 0 && (
        <ul className="description__features">
          {features.map(({ title, text: detail }, index) => (
            <li key={index} lang={lang}>
              {title && <strong>{title}</strong>}
              {detail}
            </li>
          ))}
        </ul>
      )}
      {notes.length > 0 && (
        <div className={`description__notes ${isLong(notes) ? 'description__columns' : ''}`}>
          {notes.map((block, index) => (
            <Paragraph key={index} block={block} lang={lang} />
          ))}
        </div>
      )}
    </div>
  )
}
