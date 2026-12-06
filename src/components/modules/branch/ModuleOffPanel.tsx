import { useTranslation } from 'react-i18next';
import { FiSlash } from 'react-icons/fi';

/** Drawn in place of a screen whose module the branch has switched off. */
const ModuleOffPanel = ({ title }: { title: string }) => {
  const { t } = useTranslation('common');
  const name = t(`branchModules.names.${title}`, title);
  return (
    <section className="mx-auto mt-10 max-w-lg rounded-md border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-6 text-center">
      <FiSlash className="mx-auto mb-3 text-3xl text-[rgb(var(--c-text-muted))]" aria-hidden />
      <h1 className="mb-1 text-base font-semibold text-[rgb(var(--c-text))]">
        {t('branchModules.gate.title', { name })}
      </h1>
      <p className="text-sm text-[rgb(var(--c-text-muted))]">{t('branchModules.gate.hint', { name })}</p>
    </section>
  );
};

export default ModuleOffPanel;
