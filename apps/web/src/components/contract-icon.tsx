import type { ReactNode, SVGProps } from 'react';
import type { ContractKind, HouseSlot } from '../features/house/contracts';

const paths: Readonly<Record<ContractKind | HouseSlot, ReactNode>> = {
  electricity: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  gas: (
    <path d="M12 3c3 4 6 6.5 6 10.5a6 6 0 0 1-12 0C6 11 8 9.5 9 7c1 2 2 2.5 3 3 0-2.5-1-4.5 0-7Z" />
  ),
  water: <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z" />,
  internet: (
    <>
      <path d="M3 9a13 13 0 0 1 18 0" />
      <path d="M6.5 12.5a8 8 0 0 1 11 0" />
      <path d="M10 16a3 3 0 0 1 4 0" />
      <circle cx="12" cy="19" r="0.8" />
    </>
  ),
  waste: (
    <>
      <path d="M4 7h16M9 7V4h6v3" />
      <path d="M6 7l1 13h10l1-13" />
    </>
  ),
  housing: (
    <>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M18 12v3M21 12v2" />
    </>
  ),
  mortgage: (
    <>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M18 12v3M21 12v2" />
    </>
  ),
  rent: (
    <>
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M18 12v3M21 12v2" />
    </>
  ),
  condominium: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1.5" />
      <path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M11 21v-3h2v3" />
    </>
  ),
  home_insurance: <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />,
  car_insurance: (
    <>
      <path d="M4 16v-4l2-5h12l2 5v4z" />
      <circle cx="7.5" cy="16.5" r="1.5" />
      <circle cx="16.5" cy="16.5" r="1.5" />
    </>
  ),
  health_insurance: (
    <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" />
  ),
  mobile: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 18h2" />
    </>
  ),
  gym: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" />,
  subscription: (
    <>
      <rect x="3" y="5" width="18" height="13" rx="2" />
      <path d="m10 9 5 2.5-5 2.5z" />
    </>
  ),
  other: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4" />
    </>
  ),
};

export const ContractIcon = ({
  kind,
  ...props
}: SVGProps<SVGSVGElement> & { kind: ContractKind | HouseSlot }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    {paths[kind]}
  </svg>
);
