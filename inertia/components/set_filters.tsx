import ThemePicker from '~/components/theme_picker'
import FilterBar, {
  PillGroup,
  Range,
  partsPresets,
  rangeLabel,
  yearPresets,
  type ActiveFilter,
} from '~/components/filter_bar'
import { useI18n, type MessageKey } from '~/i18n'

export type ThemeOption = { slug: string; name: string; depth: number }

// "Plus récents" is the first choice of the menu (no sort in the URL)
const SORTS = ['oldest', 'name', 'parts_desc', 'parts_asc', 'price_asc', 'price_desc'] as const
const STATUSES = ['upcoming', 'available', 'retired', 'unknown'] as const
// Spare parts (kind "parts") stay in the catalogue but have no button of their own
const TYPES = ['set', 'book', 'gear', 'bundle', 'all'] as const
const CONDITIONS = ['in_box', 'sealed', 'partial'] as const
const BUILD_STATUSES = ['todo', 'building', 'done'] as const
/** One state of an owned set, as on its page */
const SET_STATES = ['sealed', 'todo', 'building', 'done', 'stored'] as const
/** Sets whose state was never filled in */
const NOT_SET = 'aucun'
/** Complete or not (incomplete: chosen so, or with parts noted as missing) */
const COMPLETE = 'complet'
const INCOMPLETE = 'incomplet'

/**
 * Set filters: search, sort, then product type, theme, year, pieces and status (and
 * condition in a collection) in the panel. The price is no longer offered, but an old
 * link with a price still shows its chip, to remove it.
 */
export default function SetFilters({
  query,
  themeOptions,
  action = '/sets',
  defaultType = 'set',
  showCondition = false,
  total,
}: {
  query: Record<string, string>
  themeOptions: ThemeOption[]
  action?: string
  /** Type selected when the URL has none ("all" in a collection) */
  defaultType?: (typeof TYPES)[number]
  /** Condition of owned sets (collection page) */
  showCondition?: boolean
  /** Number of results (button of the phone sheet) */
  total?: number
}) {
  const { t, formatPrice, formatNumber, priceCurrency } = useI18n()
  const value = (key: string) => query[key] ?? ''

  const active: ActiveFilter[] = []
  if (query.theme) {
    const theme = themeOptions.find((option) => option.slug === query.theme)
    active.push({
      keys: ['theme', 'subtheme'],
      label: t('filters.chip', {
        name: t('filters.themeShort'),
        value: theme?.name ?? query.theme,
      }),
    })
  }
  if (query.year_min || query.year_max) {
    active.push({
      keys: ['year_min', 'year_max'],
      label: t('filters.chip', {
        name: t('filters.year'),
        value: rangeLabel(t, query.year_min, query.year_max),
      }),
    })
  }
  if (query.parts_min || query.parts_max) {
    active.push({
      keys: ['parts_min', 'parts_max'],
      label: t('filters.chip', {
        name: t('filters.partsShort'),
        value: rangeLabel(t, query.parts_min, query.parts_max),
      }),
    })
  }
  if (query.price_min || query.price_max) {
    active.push({
      keys: ['price_min', 'price_max'],
      label: t('filters.chip', {
        name: t('filters.priceShort'),
        value: rangeLabel(t, query.price_min, query.price_max, (price) =>
          formatPrice(Number(price), priceCurrency)!
        ),
      }),
    })
  }
  if (query.status && (STATUSES as readonly string[]).includes(query.status)) {
    active.push({
      keys: ['status'],
      label: t(`status.${query.status as (typeof STATUSES)[number]}`),
    })
  }
  if (showCondition && query.condition === NOT_SET) {
    active.push({ keys: ['condition'], label: t('filters.conditionNotSet') })
  }
  if (showCondition && query.montage === NOT_SET) {
    active.push({ keys: ['montage'], label: t('filters.buildNotSet') })
  }
  if (showCondition && query.etat) {
    const label =
      query.etat === NOT_SET
        ? t('filters.conditionNotSet')
        : (SET_STATES as readonly string[]).includes(query.etat)
          ? t(`state.${query.etat as (typeof SET_STATES)[number]}`)
          : null
    if (label) active.push({ keys: ['etat'], label })
  }
  if (showCondition && (query.complet === COMPLETE || query.complet === INCOMPLETE)) {
    active.push({
      keys: ['complet'],
      label: t(query.complet === COMPLETE ? 'details.complete' : 'details.incomplete'),
    })
  }
  if (
    showCondition &&
    query.condition &&
    (CONDITIONS as readonly string[]).includes(query.condition)
  ) {
    active.push({
      keys: ['condition'],
      label: t(`condition.${query.condition as (typeof CONDITIONS)[number]}`),
    })
  }
  if (
    showCondition &&
    query.montage &&
    (BUILD_STATUSES as readonly string[]).includes(query.montage)
  ) {
    active.push({
      keys: ['montage'],
      label: t(`build.${query.montage as (typeof BUILD_STATUSES)[number]}`),
    })
  }

  return (
    <FilterBar
      action={action}
      query={query}
      defaults={{ type: defaultType }}
      searchPlaceholder={t('filters.qPlaceholder')}
      sortOptions={SORTS.map((sort) => ({ value: sort, label: t(`sort.${sort}` as MessageKey) }))}
      active={active}
      total={total}
    >
      <PillGroup
        name="type"
        legend={t('filters.type')}
        value={value('type') || defaultType}
        options={TYPES.map((type) => ({ value: type, label: t(`kind.${type}`) }))}
      />

      <ThemePicker options={themeOptions} value={value('theme')} />

      <Range
        name="year"
        legend={t('filters.year')}
        minLabel={t('filters.yearMin')}
        maxLabel={t('filters.yearMax')}
        query={query}
        min={1949}
        max={2100}
        presets={yearPresets(t)}
        anyLabel={t('filters.anyYear')}
      />
      <Range
        name="parts"
        legend={t('filters.parts')}
        minLabel={t('filters.partsMin')}
        maxLabel={t('filters.partsMax')}
        query={query}
        min={0}
        presets={partsPresets(t, formatNumber)}
        anyLabel={t('filters.anyParts')}
      />
      <PillGroup
        name="status"
        legend={t('filters.status')}
        value={value('status')}
        options={[
          { value: '', label: t('filters.allStatuses') },
          ...STATUSES.map((status) => ({ value: status, label: t(`status.${status}`) })),
        ]}
      />

      {showCondition && (
        <PillGroup
          name="etat"
          legend={t('filters.state')}
          value={value('etat')}
          options={[
            { value: '', label: t('filters.allConditions') },
            ...SET_STATES.map((state) => ({ value: state, label: t(`state.${state}`) })),
            { value: NOT_SET, label: t('details.noCondition') },
          ]}
        />
      )}

      {showCondition && (
        <PillGroup
          name="complet"
          legend={t('filters.completeness')}
          value={value('complet')}
          options={[
            { value: '', label: t('filters.allBuilds') },
            { value: COMPLETE, label: t('details.complete') },
            { value: INCOMPLETE, label: t('details.incomplete') },
          ]}
        />
      )}
    </FilterBar>
  )
}
