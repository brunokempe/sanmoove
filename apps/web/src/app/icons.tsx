import type { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const SearchIcon = () => (
  <Icon>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icon>
);
export const MenuIcon = () => (
  <Icon>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);
export const CartIcon = () => (
  <Icon>
    <path d="M3 4h2.5l2.2 10.5h10.2L20 7.5H6.3" />
    <circle cx="9" cy="19" r="1.3" />
    <circle cx="16.5" cy="19" r="1.3" />
  </Icon>
);
export const OrdersIcon = () => (
  <Icon>
    <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />
  </Icon>
);
export const PinIcon = () => (
  <Icon>
    <path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.500C5 14.800 12 21 12 21z" />
    <circle cx="12" cy="9.500" r="2.400" />
  </Icon>
);
export const UserIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c.8-3.800 3.800-6 7.500-6s6.700 2.200 7.500 6" />
  </Icon>
);
export const InstagramIcon = () => (
  <Icon>
    <rect x="4" y="4" width="16" height="16" rx="4.5" />
    <circle cx="12" cy="12" r="3.700" />
    <path d="M16.600 7.400h.01" />
  </Icon>
);
export const WhatsAppIcon = () => (
  <Icon>
    <path d="M4 20l1.200-4A8 8 0 118.200 18.900z" />
    <path d="M9 8.500c0 3.500 3 6.500 6.500 6.500l.8-1.700-2.200-1-1 1c-1.200-.5-2-1.300-2.500-2.500l1-1-1-2.200z" />
  </Icon>
);
