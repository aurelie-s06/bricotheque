import AppLayout from '~/layouts/app'
import AdminShell from '~/components/admin_shell'
import ImageUrlForm, { type AdminImageItem } from '~/components/image_url_form'
import TranslationForm, { type TranslationItem } from '~/components/translation_form'
import { type InertiaProps } from '~/types'
import { useI18n } from '~/i18n'

type Props = InertiaProps<{ item: AdminImageItem; translation: TranslationItem | null }>

export default function AdminImageEdit({ item, translation }: Props) {
  const { t } = useI18n()
  return (
    <AdminShell title={t(item.kind === 'sets' ? 'admin.edit.set' : 'admin.edit.minifig')}>
      {item.importedUrl && (
        <p className="text-muted">
          {t('admin.image.imported')} <code>{item.importedUrl}</code>
        </p>
      )}
      <p className="text-muted">{t('admin.image.clearHint')}</p>
      <ImageUrlForm item={item} />
      {translation ? (
        <TranslationForm item={translation} />
      ) : (
        item.kind === 'sets' && <p className="text-muted">{t('admin.edit.noDescription')}</p>
      )}
    </AdminShell>
  )
}

AdminImageEdit.layout = [AppLayout]
