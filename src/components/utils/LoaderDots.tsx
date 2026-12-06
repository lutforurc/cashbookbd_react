import LogoLoader from '../../common/Loader/LogoLoader';

/**
 * The small inline loader -- inside a button, beside a field. It was three
 * bouncing dots; it is the logo loader now, at the size the dots stood.
 * `isLight` says it sits on a filled button, where the cells must be white.
 */
function LoaderDots({ isLight }: { isLight?: boolean }) {
  return (
    <span className="mx-auto inline-flex h-6 w-12 items-center justify-center">
      <LogoLoader size={22} className={isLight ? 'text-white' : undefined} />
    </span>
  );
}

export default LoaderDots;
