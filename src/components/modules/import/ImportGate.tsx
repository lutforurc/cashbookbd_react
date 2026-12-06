import type { ComponentType } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiSlash } from 'react-icons/fi';

/**
 * Every import screen sits behind the branch's Import Module switch. The menu
 * already hides when it is off; this answers a typed or bookmarked address.
 * Until the settings arrive nothing is drawn, so the panel never flashes.
 */
export const withImportGate = <P extends object>(Screen: ComponentType<P>) => {
  const Gated = (props: P) => {
    const { t } = useTranslation('common');
    const settings = useSelector((s: any) => s.settings);
    if (!settings?.data) return null;
    if (String(settings.data.branch?.import_module) === '1') return <Screen {...props} />;
    return (
      <section className="mx-auto mt-10 max-w-lg rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 text-center">
        <FiSlash className="mx-auto mb-3 text-3xl text-[rgb(var(--c-text-muted))]" aria-hidden />
        <h1 className="mb-1 text-base font-semibold text-[rgb(var(--c-text))]">{t('importFile.gate.title')}</h1>
        <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.gate.hint')}</p>
      </section>
    );
  };
  return Gated;
};
