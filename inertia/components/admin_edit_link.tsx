import { usePage } from '@inertiajs/react'
import { Link } from '@adonisjs/inertia/react'
import { Pencil } from 'lucide-react'
import { useI18n } from '~/i18n'

/**
 * Small pencil on the picture of a set or minifig page, only for the
 * administrators: opens the form of the picture and the translation.
 */
export default function AdminEditLink({ kind, id }: { kind: 'sets' | 'minifigs'; id: number }) {
  const { props } = usePage()
  const { t } = useI18n()
  if (!props.user?.isAdmin) return null
  const label = t(kind === 'sets' ? 'admin.edit.set' : 'admin.edit.minifig')
  return (
    <Link href={`/admin/images/${kind}/${id}`} className="admin-edit-link" title={label}>
      <Pencil size={16} aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </Link>
  )
}
