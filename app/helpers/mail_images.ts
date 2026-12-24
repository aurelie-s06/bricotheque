const REBRICKABLE = 'https://cdn.rebrickable.com/media/sets/'

/**
 * Picture of a set or minifig for an email: the one pasted in the back office first, else the
 * imported one (the 250 px thumbnail of the Rebrickable CDN, lighter than the full picture).
 * Null when the imported picture is known as broken: the email shows a "no picture" box.
 */
export function mailImage(row: {
  img_url: string | null
  img_url_manual: string | null
  img_broken_at: unknown
}) {
  if (row.img_url_manual) return row.img_url_manual
  if (!row.img_url || row.img_broken_at) return null
  return row.img_url.startsWith(REBRICKABLE)
    ? `https://cdn.rebrickable.com/media/thumbs/sets/${row.img_url.slice(REBRICKABLE.length)}/250x250p.jpg`
    : row.img_url
}
