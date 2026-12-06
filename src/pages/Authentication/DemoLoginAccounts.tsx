import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiLogIn } from 'react-icons/fi';
import httpService from '../../components/services/httpService';
import { API_DEMO_CARDS_URL } from '../../components/services/apiRoutes';

/** One built demo business, as GET demo/cards lists it. */
interface DemoCard {
  key: string;
  name: string;
}

interface DemoLoginAccountsProps {
  /** Signs in as that demo. The server holds the login; no password reaches the page. */
  onDemoLogin: (key: string) => void;
}

/**
 * The demo businesses on the sign-in page.
 *
 * The server decides: demo/cards answers an empty list anywhere but staging or
 * a developer's machine, so production renders nothing here. A card only
 * appears once its demo branch has been built (VR Settings -> Demo Data).
 */
const DemoLoginAccounts: React.FC<DemoLoginAccountsProps> = ({ onDemoLogin }) => {
  const { t } = useTranslation();
  const [cards, setCards] = useState<DemoCard[]>([]);

  useEffect(() => {
    httpService
      .get(API_DEMO_CARDS_URL)
      .then((res: any) => setCards(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch(() => setCards([]));
  }, []);

  if (!cards.length) return null;

  return (
    <div className="mt-6 rounded-xl border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-4 shadow-default sm:p-6">
      <h3 className="text-sm font-semibold text-[rgb(var(--c-text))]">{t('demoLogin.title')}</h3>
      <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('demoLogin.hint')}</p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => onDemoLogin(card.key)}
            className="flex items-center justify-between gap-2 rounded-lg border border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] px-3 py-2.5 text-left text-sm font-semibold text-[rgb(var(--c-text))] transition-colors hover:border-[rgb(var(--c-primary))] hover:text-[rgb(var(--c-primary))]"
          >
            <span>{t(`demoLogin.cards.${card.key}`, { defaultValue: card.name })}</span>
            <FiLogIn className="h-4 w-4 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
};

export default DemoLoginAccounts;
