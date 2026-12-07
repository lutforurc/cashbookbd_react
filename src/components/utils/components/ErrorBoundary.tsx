import React from 'react';
import i18n from '../../../i18n';
import { buttonClass } from '../../../theme/buttonStyles';
import { CARD } from '../../../theme/surfaceStyles';

/**
 * Catches a render crash in one screen so the header and sidebar stay up.
 * Without it React unmounts the whole root and the user gets a white page.
 * DefaultLayout keys it by pathname, so moving to another screen clears it.
 */
type Props = { children: React.ReactNode; quiet?: boolean };
type State = { error: Error | null };

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    // A pop-up host that fails just disappears; a screen says what happened.
    if (this.props.quiet) return null;

    return (
      <div className={`${CARD} mx-auto mt-10 max-w-lg rounded-lg p-6 text-center`}>
        <h2 className="text-lg font-semibold text-[rgb(var(--c-text))]">{i18n.t('errorBoundary.title')}</h2>
        <p className="mt-2 text-sm text-[rgb(var(--c-text-muted))]">{i18n.t('errorBoundary.body')}</p>
        <button type="button" className={buttonClass('default', 'mt-4 px-5')} onClick={() => window.location.reload()}>
          {i18n.t('errorBoundary.reload')}
        </button>
      </div>
    );
  }
}
