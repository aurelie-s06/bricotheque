import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import SetImage, { thumbnailOf } from '~/components/set_image'
import AdminEditLink from '~/components/admin_edit_link'
import { useI18n } from '~/i18n'

export type GalleryImage = { url: string; thumbnailUrl: string | null }

/** Horizontal distance (px) that turns a touch into a swipe */
const SWIPE_DISTANCE = 40

/** Keys typed in a field, a list or a menu are not for the gallery */
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.closest('[role="listbox"], [role="menu"], [role="slider"], [role="tablist"]') !== null
  )
}

/**
 * Main picture of a set page and its additional pictures (Brickset): arrows
 * on the sides, the left and right keys of the keyboard (while the gallery
 * is on screen), a swipe on touch screens, and a row of thumbnails. The
 * last picture leads back to the first. Without additional pictures, only
 * the main picture, as before.
 */
export default function SetGallery({
  setId,
  imgUrl,
  gallery,
  alt,
}: {
  setId: number
  imgUrl: string | null
  gallery: GalleryImage[]
  /** Text of the main picture; the others get "photo n of …" */
  alt: string
}) {
  const { t } = useI18n()
  const [selected, setSelected] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLUListElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const pictures = [
    { url: imgUrl, thumbnailUrl: thumbnailOf(imgUrl) },
    ...gallery.map((image) => ({ url: image.url, thumbnailUrl: image.thumbnailUrl })),
  ]
  const total = pictures.length

  const go = useCallback(
    (step: number) => setSelected((current) => (current + step + total) % total),
    [total]
  )

  // Left and right keys, only while the gallery can be seen
  useEffect(() => {
    if (total < 2) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (isTyping(event.target)) return
      const box = root.current?.getBoundingClientRect()
      if (!box || box.bottom <= 0 || box.top >= window.innerHeight) return
      event.preventDefault()
      go(event.key === 'ArrowLeft' ? -1 : 1)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [go, total])

  // The chosen thumbnail stays visible in its row (without moving the page)
  useEffect(() => {
    const list = thumbs.current
    const item = list?.children[selected] as HTMLElement | undefined
    if (!list || !item) return
    if (item.offsetLeft < list.scrollLeft) {
      list.scrollLeft = item.offsetLeft
    } else if (item.offsetLeft + item.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollLeft = item.offsetLeft + item.offsetWidth - list.clientWidth
    }
  }, [selected])

  if (gallery.length === 0) {
    return (
      <div className="set-detail__media">
        <SetImage src={imgUrl} alt={alt} eager item={{ kind: 'sets', id: setId }} />
        <AdminEditLink kind="sets" id={setId} />
      </div>
    )
  }

  const current = pictures[selected] ?? pictures[0]
  const currentAlt =
    selected === 0 ? alt : t('set.photoAlt', { name: alt, number: selected + 1, total })

  return (
    <div
      ref={root}
      className="set-detail__media set-detail__media--gallery"
      role="group"
      aria-roledescription={t('set.gallery')}
      aria-label={t('set.photos', { count: total })}
    >
      <div
        className="set-gallery__main"
        onTouchStart={(event) => {
          const touch = event.touches[0]
          touchStart.current = { x: touch.clientX, y: touch.clientY }
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current
          touchStart.current = null
          const touch = event.changedTouches[0]
          if (!start || !touch) return
          const dx = touch.clientX - start.x
          const dy = touch.clientY - start.y
          // A horizontal move only: scrolling the page stays possible
          if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
            go(dx < 0 ? 1 : -1)
          }
        }}
      >
        {/* key: a new picture starts again from its own loading state */}
        <SetImage
          key={current.url ?? 'none'}
          src={current.url}
          alt={currentAlt}
          eager
          item={selected === 0 ? { kind: 'sets', id: setId } : undefined}
        />
        <button
          type="button"
          className="set-gallery__arrow set-gallery__arrow--previous"
          aria-label={t('set.photoPrevious')}
          onClick={() => go(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          className="set-gallery__arrow set-gallery__arrow--next"
          aria-label={t('set.photoNext')}
          onClick={() => go(1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
        <p className="set-gallery__counter" aria-live="polite">
          {t('set.photoCurrent', { number: selected + 1, total })}
        </p>
        <AdminEditLink kind="sets" id={setId} />
      </div>

      <ul ref={thumbs} className="set-gallery__thumbs">
        {pictures.map((picture, index) => (
          <li key={`${index}-${picture.url}`}>
            <button
              type="button"
              className="set-gallery__thumb"
              aria-pressed={index === selected}
              aria-label={t('set.photoShow', { number: index + 1, total })}
              onClick={() => setSelected(index)}
            >
              <img
                src={picture.thumbnailUrl ?? picture.url ?? '/images/placeholder-set.svg'}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </button>
          </li>
        ))}
      </ul>
      <p className="set-gallery__credit">{t('set.photosCredit')}</p>
    </div>
  )
}
