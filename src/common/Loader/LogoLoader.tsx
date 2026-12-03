/**
 * The app's only loading mark: the CashBookBD logo in motion.
 *
 * Seven ledger cells and a coin on a ring of eight places. The coin goes round
 * clockwise; the cell ahead of it shrinks out and grows back behind it. The
 * motion itself is CSS (css/style.css, "The loader") so this file is only the
 * drawing. Loader (the full-screen one) and LoaderDots (the small inline one)
 * both draw this, so a change here reaches every loading state in the app.
 *
 * The cells take the current text colour, so a caller colours it the way it
 * would colour text: `--c-loader` (theme/tokens.css) by default, `text-white` on a filled button.
 */

/** The ring's eight places, clockwise from the top-left, as (column, row). */
const RING = [
  [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1],
] as const;

/** Where the coin rests in the logo: the mouth of the C. */
const COIN_HOME = 3;
const STEP_SECONDS = 0.2;

type LogoLoaderProps = {
  /** Width and height in pixels. */
  size?: number;
  className?: string;
};

const LogoLoader = ({ size = 40, className = 'text-[rgb(var(--c-loader))]' }: LogoLoaderProps) => (
  <svg
    role="status"
    aria-label="Loading"
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={className}
  >
    {RING.map(([column, row], place) => {
      // The step in which the coin arrives here, counted from its home.
      const turn = (place - COIN_HOME - 1 + RING.length) % RING.length;
      return (
        <rect
          key={place}
          x={4 + 20 * column}
          y={4 + 20 * row}
          width={16}
          height={16}
          rx={4}
          fill="currentColor"
          className={`logo-loader-cell${place === COIN_HOME ? ' logo-loader-cell-home' : ''}`}
          // Negative, so the mark is already mid-round on its first frame.
          style={{ animationDelay: `${(turn - RING.length) * STEP_SECONDS}s` }}
        />
      );
    })}
    <circle cx={12} cy={12} r={8.5} className="logo-loader-coin" />
  </svg>
);

export default LogoLoader;
