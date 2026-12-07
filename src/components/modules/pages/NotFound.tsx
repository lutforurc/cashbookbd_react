import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClass } from '../../../theme/buttonStyles';

/** The catch-all route: a mistyped or stale address used to show a blank page. */
export default function NotFound() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <h1 className="text-xl font-semibold text-[rgb(var(--c-text))]">{t('notFound.title')}</h1>
        <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">{t('notFound.body')}</p>
        <button type="button" className={buttonClass('default', 'mt-4 px-5')} onClick={() => navigate('/')}>
          {t('notFound.home')}
        </button>
      </div>
    </div>
  );
}
