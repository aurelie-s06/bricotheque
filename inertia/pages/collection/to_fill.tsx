import { Form, Link } from '@adonisjs/inertia/react'
import { PartyPopper } from 'lucide-react'
import { type Data } from '@generated/data'
import AppLayout from '~/layouts/app'
import Seo from '~/components/seo'
import Breadcrumb from '~/components/breadcrumb'
import SetImage from '~/components/set_image'
import Pagination, { type PaginationData } from '~/components/pagination'
import { PillGroup } from '~/components/filter_bar'
import { SET_STATES, type SetState } from '~/components/collection_details'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'
import { displaySetNum } from '~/lib/set_number'

type Entry = {
  quantity: number
  state: SetState | null
  buildStep: number | null
  complete: boolean | null
}

type Props = InertiaProps<{
  sets: Data.BrickSet[]
  entries: Record<string, Entry>
  pagination: PaginationData
}>

/**
 * Owned sets whose state or complete or not is missing, one small form each:
 * a set leaves the list once both are filled in.
 */
export default function SetsToFill({ sets, entries, pagination }: Props) {
  const { t, tc, itemName } = useI18n()

  return (
    <>
      <Seo noindex title={t('toFill.title')} description={t('toFill.lead')} />
      <Breadcrumb
        items={[
          { name: t('breadcrumb.home'), url: '/' },
          { name: t('nav.collection'), url: '/ma-collection' },
          { name: t('toFill.title') },
        ]}
      />
      <div className="page-header">
        <h1>{t('toFill.title')}</h1>
        <p className="text-muted">{t('toFill.lead')}</p>
      </div>

      {sets.length > 0 ? (
        <>
          <p className="to-fill__count">
            <strong>{tc('toFill.count', pagination.total)}</strong>
          </p>
          <ol className="to-fill">
            {sets.map((set) => {
              const entry = entries[set.id]
              const completeness =
                entry.complete === true ? 'complete' : entry.complete === false ? 'incomplete' : ''
              return (
                <li key={set.id} className="to-fill__item">
                  <SetImage
                    src={set.imgUrl}
                    alt={t('image.set', { setNum: displaySetNum(set.setNum), name: itemName(set) })}
                    className="to-fill__image"
                    thumb
                  />
                  <div className="to-fill__body">
                    <h2 className="to-fill__name">
                      <Link href={set.url}>{itemName(set)}</Link>
                    </h2>
                    <p className="text-muted to-fill__meta">
                      {displaySetNum(set.setNum)}
                      {set.year ? ` · ${set.year}` : ''}
                    </p>
                    <Form
                      route="collection.set_entry"
                      routeParams={{ id: set.id }}
                      className="to-fill__form"
                      options={{ preserveScroll: true }}
                    >
                      {({ errors, processing }) => (
                        <>
                          <input type="hidden" name="quantity" value={entry.quantity} />
                          {entry.buildStep !== null && (
                            <input type="hidden" name="buildStep" value={entry.buildStep} />
                          )}
                          <div className={entry.state ? undefined : 'to-fill__missing'}>
                            <PillGroup
                              name="state"
                              legend={t('details.state')}
                              value={entry.state ?? ''}
                              options={SET_STATES.map((value) => ({
                                value,
                                label: t(`state.${value}`),
                              }))}
                            />
                          </div>
                          <div
                            className={`to-fill__completeness${
                              completeness ? '' : ' to-fill__missing'
                            }`}
                          >
                            <PillGroup
                              name="complete"
                              legend={t('details.completeness')}
                              value={completeness}
                              options={[
                                { value: 'complete', label: t('details.complete') },
                                { value: 'incomplete', label: t('details.incomplete') },
                              ]}
                            />
                          </div>
                          {(errors.state || errors.complete) && (
                            <p className="field__error">{errors.state ?? errors.complete}</p>
                          )}
                          <div>
                            <button
                              type="submit"
                              className="btn btn--sm"
                              disabled={processing}
                              aria-label={t('toFill.saveLabel', { name: itemName(set) })}
                            >
                              {processing ? t('form.saving') : t('details.save')}
                            </button>
                          </div>
                        </>
                      )}
                    </Form>
                  </div>
                </li>
              )
            })}
          </ol>
          <Pagination pagination={pagination} path="/ma-collection/a-completer" />
        </>
      ) : (
        <div className="empty-state">
          <PartyPopper size={40} aria-hidden="true" />
          <h2>{t('toFill.done')}</h2>
          <p className="text-muted">{t('toFill.doneHint')}</p>
          <Link href="/tableau-de-bord" className="btn">
            {t('toFill.toDashboard')}
          </Link>
        </div>
      )}
    </>
  )
}

SetsToFill.layout = [AppLayout]
