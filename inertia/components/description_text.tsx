import { MAX_TITLE, splitDescription } from '../../app/helpers/description_blocks'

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
