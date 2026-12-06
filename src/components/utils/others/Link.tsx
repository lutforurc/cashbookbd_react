// Link.tsx
import React from 'react';
import { Link as RouterLink } from 'react-router-dom';

interface LinkProps {
  to: string;
  children: React.ReactNode;
  className?: string;
}

const Link: React.FC<LinkProps> = ({ to, children, className = '' }) => {
  return (
    <RouterLink
      to={to}
      className={`text-white bg-button hover:bg-button-hover focus-visible:bg-button-hover focus:outline-none font-medium rounded-sm text-sm px-5 py-1 text-center inline-flex items-center  ${className || ''}`}
    >
      {children}
    </RouterLink>
  );
};

export default Link;
