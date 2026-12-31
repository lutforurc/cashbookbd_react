import LogoLoader from './LogoLoader';

const Loader = () => {
  return (
    <div data-app-loader className="fixed before:content-[''] before:bg-gray-500/30 before:absolute before:w-full before:-z-99 before:h-full left-[50%] top-[50%] translate-y-[-50%] translate-x-[-50%] w-full h-full z-999 bg-transparent flex items-center justify-center text-sm text-left rtl:text-right text-gray-500 dark:text-gray-400">
      <LogoLoader size={56} />
    </div>
  );
};

export default Loader;
