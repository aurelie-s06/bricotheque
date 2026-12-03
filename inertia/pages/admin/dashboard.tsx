import { Link } from '@adonisjs/inertia/react'
import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import AdminFigures from '~/components/admin_figures'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Props = InertiaProps<{
  figures: {
    sets: number
    minifigs: number
    users: number
    setsWithoutImage: number
    minifigsWithoutImage: number
    untranslated: number
    pendingMerges: number
  }
  lastUpdate: string | null
}>

export default function AdminDashboard({ figures, lastUpdate }: Props) {
  const { t, dateNode } = useI18n()
  return (
    <AdminShell title={t('admin.nav.dashboard')}>
      <AdminFigures
        figures={[
          { label: t('admin.figures.sets'), value: figures.sets },
          { label: t('admin.figures.minifigs'), value: figures.minifigs },
          { label: t('admin.figures.users'), value: figures.users, href: '/admin/utilisateurs' },
          {
            label: t('admin.figures.setsWithoutImage'),
            value: figures.setsWithoutImage,
            href: '/admin/images?type=sets',
          },
          {
            label: t('admin.figures.minifigsWithoutImage'),
            value: figures.minifigsWithoutImage,
            href: '/admin/images?type=minifigs',
          },
          { label: t('admin.figures.untranslated'), value: figures.untranslated },
          {
            label: t('admin.figures.pendingMerges'),
            value: figures.pendingMerges,
            href: '/admin/ajouts',
          },
        ]}
      />
      <p className="admin-note">
        {t('admin.lastUpdate')} {lastUpdate ? dateNode(lastUpdate) : t('admin.never')} ·{' '}
        <Link href="/admin/mises-a-jour">{t('admin.nav.updates')}</Link>
      </p>
    </AdminShell>
  )
}

AdminDashboard.layout = [AppLayout]
