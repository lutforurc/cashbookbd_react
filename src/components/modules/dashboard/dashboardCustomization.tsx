import { ICON_BUTTON_QUIET } from '../../../theme/buttonStyles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiChevronDown, FiChevronUp, FiEye, FiEyeOff, FiSettings, FiX } from 'react-icons/fi';
import { API_USER_DASHBOARD_PREFERENCES_URL } from '../../services/apiRoutes';
import httpService from '../../services/httpService';
import { Button } from '../../../pages/UiElements/CustomButtons';

export type DashboardDensity = 'comfortable' | 'compact';

export type DashboardWidget = {
  id: string;
  title: string;
  defaultVisible?: boolean;
};

type DashboardPreferences = {
  order: string[];
  hidden: string[];
  density: DashboardDensity;
};

type DashboardCustomizationSyncOptions = {
  dashboardKey?: string;
  branchId?: number | string | null;
  enabled?: boolean;
};

const defaultPreferences: DashboardPreferences = {
  order: [],
  hidden: [],
  density: 'comfortable',
};

const normalizePreferences = (preferences: any): DashboardPreferences => ({
  order: Array.isArray(preferences?.order)
    ? preferences.order.filter((id: any) => typeof id === 'string' && id)
    : [],
  hidden: Array.isArray(preferences?.hidden)
    ? preferences.hidden.filter((id: any) => typeof id === 'string' && id)
    : [],
  density: preferences?.density === 'compact' ? 'compact' : 'comfortable',
});

const samePreferences = (
  left: DashboardPreferences,
  right: DashboardPreferences,
) => JSON.stringify(left) === JSON.stringify(right);

const readPreferences = (storageKey: string): DashboardPreferences => {
  if (typeof window === 'undefined') return { ...defaultPreferences };

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { ...defaultPreferences };

    return normalizePreferences(JSON.parse(raw));
  } catch {
    return { ...defaultPreferences };
  }
};

/**
 * The cards the user's role may see on one dashboard, as the owner set them
 * (settings.dashboard_cards). null = no rule, every card.
 */
const roleAllowedCards = (dashboardCards: any, dashboardKey?: string): Set<string> | null => {
  if (!dashboardKey || !dashboardCards || typeof dashboardCards !== 'object') return null;
  const ids = dashboardCards[dashboardKey];
  return Array.isArray(ids) ? new Set(ids.map(String)) : null;
};

export const useDashboardCustomization = (
  storageKey: string,
  allWidgets: DashboardWidget[],
  syncOptions: DashboardCustomizationSyncOptions = {},
) => {
  const dashboardCards = useSelector((state: any) => state.settings?.data?.dashboard_cards);
  const allowed = roleAllowedCards(dashboardCards, syncOptions.dashboardKey);
  // Role filter comes first: a card the role may not see is not ordered,
  // not listed in Customize, and isWidgetVisible answers false for it.
  const widgets = allowed ? allWidgets.filter((widget) => allowed.has(widget.id)) : allWidgets;
  const [preferences, setPreferences] = useState<DashboardPreferences>(() =>
    readPreferences(storageKey),
  );
  const canSync =
    syncOptions.enabled !== false &&
    Boolean(syncOptions.dashboardKey) &&
    Boolean(syncOptions.branchId);
  const remoteLoadedRef = useRef(!canSync);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences));
  }, [preferences, storageKey]);

  useEffect(() => {
    setPreferences(readPreferences(storageKey));
    remoteLoadedRef.current = !canSync;
  }, [canSync, storageKey]);

  useEffect(() => {
    if (!canSync) return;

    let active = true;

    const loadPreferences = async () => {
      try {
        const response = await httpService.get(API_USER_DASHBOARD_PREFERENCES_URL, {
          params: {
            dashboard: syncOptions.dashboardKey,
            branch_id: syncOptions.branchId,
          },
        });
        const remotePreferences = normalizePreferences(
          response?.data?.data?.data?.preferences,
        );

        if (!active) return;

        if (
          remotePreferences.order.length ||
          remotePreferences.hidden.length ||
          remotePreferences.density !== defaultPreferences.density
        ) {
          setPreferences((current) =>
            samePreferences(current, remotePreferences) ? current : remotePreferences,
          );
        }
      } catch {
        // Keep local preferences when the API is unavailable.
      } finally {
        if (active) {
          remoteLoadedRef.current = true;
        }
      }
    };

    loadPreferences();

    return () => {
      active = false;
    };
  }, [canSync, syncOptions.branchId, syncOptions.dashboardKey]);

  useEffect(() => {
    if (!canSync || !remoteLoadedRef.current) return;

    const timeoutId = window.setTimeout(() => {
      httpService
        .post(API_USER_DASHBOARD_PREFERENCES_URL, {
          dashboard: syncOptions.dashboardKey,
          branch_id: syncOptions.branchId,
          preferences,
        })
        .catch(() => {
          // Local storage still keeps the layout if the network request fails.
        });
    }, 500);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [canSync, preferences, syncOptions.branchId, syncOptions.dashboardKey]);

  const orderedWidgets = useMemo(() => {
    const knownIds = new Set(widgets.map((widget) => widget.id));
    const orderedIds = [
      ...preferences.order.filter((id) => knownIds.has(id)),
      ...widgets
        .map((widget) => widget.id)
        .filter((id) => !preferences.order.includes(id)),
    ];

    return orderedIds
      .map((id) => widgets.find((widget) => widget.id === id))
      .filter((widget): widget is DashboardWidget => Boolean(widget));
  }, [preferences.order, widgets]);

  const visibleWidgets = useMemo(
    () =>
      orderedWidgets.filter(
        (widget) =>
          widget.defaultVisible !== false && !preferences.hidden.includes(widget.id),
      ),
    [orderedWidgets, preferences.hidden],
  );

  const toggleWidget = (id: string) => {
    setPreferences((current) => {
      const isHidden = current.hidden.includes(id);

      return {
        ...current,
        hidden: isHidden
          ? current.hidden.filter((hiddenId) => hiddenId !== id)
          : [...current.hidden, id],
      };
    });
  };

  const moveWidget = (id: string, direction: 'up' | 'down') => {
    setPreferences((current) => {
      const currentOrder = [
        ...current.order.filter((orderedId) =>
          widgets.some((widget) => widget.id === orderedId),
        ),
        ...widgets
          .map((widget) => widget.id)
          .filter((widgetId) => !current.order.includes(widgetId)),
      ];
      const index = currentOrder.indexOf(id);
      const targetIndex = direction === 'up' ? index - 1 : index + 1;

      if (index < 0 || targetIndex < 0 || targetIndex >= currentOrder.length) {
        return current;
      }

      const nextOrder = [...currentOrder];
      [nextOrder[index], nextOrder[targetIndex]] = [
        nextOrder[targetIndex],
        nextOrder[index],
      ];

      return { ...current, order: nextOrder };
    });
  };

  const setDensity = (density: DashboardDensity) => {
    setPreferences((current) => ({ ...current, density }));
  };

  const reset = () => {
    setPreferences({ ...defaultPreferences });
  };

  const isWidgetVisible = (id: string) =>
    (!allowed || allowed.has(id)) && !preferences.hidden.includes(id);

  return {
    density: preferences.density,
    orderedWidgets,
    visibleWidgets,
    isWidgetVisible,
    toggleWidget,
    moveWidget,
    setDensity,
    reset,
  };
};

type DashboardCustomizeButtonProps = {
  panelClassName?: string;
  density: DashboardDensity;
  widgets: DashboardWidget[];
  isWidgetVisible: (id: string) => boolean;
  onToggleWidget: (id: string) => void;
  onMoveWidget: (id: string, direction: 'up' | 'down') => void;
  onDensityChange: (density: DashboardDensity) => void;
  onReset: () => void;
};

const DashboardCustomizeButton = ({
  panelClassName = '',
  density,
  widgets,
  isWidgetVisible,
  onToggleWidget,
  onMoveWidget,
  onDensityChange,
  onReset,
}: DashboardCustomizeButtonProps) => {
  const [open, setOpen] = useState(false);
  // A widget's title is a translation key on the dashboards that have one;
  // a plain English title comes back from t() unchanged.
  const { t } = useTranslation();

  return (
    <div className="relative ml-auto flex justify-end sm:ml-0">
      <Button
        type="button"
        onClick={() => setOpen((current) => !current)}
        variant="outline"
        className="inline-flex items-center gap-2 rounded-sm px-3 text-sm font-semibold shadow-sm"
      >
        <FiSettings className="text-base" />
        {t('stockUi.dash.customize')}
      </Button>

      {open ? (
        <div className={`absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] shadow-5 ${panelClassName}`}>
          <div className="flex items-center justify-between border-b border-[rgb(var(--c-border))] px-4 py-3">
            <span className="text-sm font-bold text-slate-800 dark:text-[rgb(var(--c-text))]">
              {t('stockUi.dash.dashboardWidgets')}
            </span>
            <Button
              type="button"
              onClick={() => setOpen(false)}
              className={ICON_BUTTON_QUIET}
              aria-label={t('stockUi.dash.closeCustomization')}
            >
              <FiX />
            </Button>
          </div>

          <div className="border-b border-[rgb(var(--c-border))] px-4 py-3">
            <div className="grid grid-cols-2 overflow-hidden rounded-sm border border-[rgb(var(--c-border))] text-xs font-semibold">
              <Button
                type="button"
                onClick={() => onDensityChange('comfortable')}
                className={`px-3 py-2 transition ${
                  density === 'comfortable'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {t('stockUi.dash.expanded')}
              </Button>
              <Button
                type="button"
                onClick={() => onDensityChange('compact')}
                className={`px-3 py-2 transition ${
                  density === 'compact'
                    ? 'bg-primary text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {t('stockUi.dash.compact')}
              </Button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto py-2">
            {widgets.map((widget, index) => {
              const visible = isWidgetVisible(widget.id);
              const title = t(widget.title);

              return (
                <div
                  key={widget.id}
                  className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-700/50"
                >
                  <Button
                    type="button"
                    onClick={() => onToggleWidget(widget.id)}
                    className={`flex w-8 items-center justify-center rounded-sm border transition ${
 visible
 ?'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/40 dark:bg-emerald-900/20 dark:text-emerald-300':'border-[rgb(var(--c-border))] bg-[rgb(var(--c-page))] text-slate-400'}`}
                    aria-label={visible ? t('stockUi.dash.hideWidget', { title }) : t('stockUi.dash.showWidget', { title })}
                  >
                    {visible ? <FiEye /> : <FiEyeOff />}
                  </Button>
                  <span className="min-w-0 flex-1 truncate font-semibold text-slate-700 dark:text-slate-100">
                    {title}
                  </span>
                  <Button
                    type="button"
                    onClick={() => onMoveWidget(widget.id, 'up')}
                    disabled={index === 0}
                    variant="outline"
                    className="flex w-8 items-center justify-center rounded-sm disabled:opacity-40"
                    aria-label={t('stockUi.dash.moveUp', { title })}
                  >
                    <FiChevronUp />
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onMoveWidget(widget.id, 'down')}
                    disabled={index === widgets.length - 1}
                    variant="outline"
                    className="flex w-8 items-center justify-center rounded-sm disabled:opacity-40"
                    aria-label={t('stockUi.dash.moveDown', { title })}
                  >
                    <FiChevronDown />
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[rgb(var(--c-border))] px-4 py-3">
            <Button
              type="button"
              onClick={onReset}
              variant="outline"
              className="w-full rounded-sm px-3 text-sm font-semibold"
            >
              {t('stockUi.dash.resetLayout')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default DashboardCustomizeButton;
