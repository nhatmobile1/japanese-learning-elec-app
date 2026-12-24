import type { JSX, ReactNode } from 'react';

interface IconProps {
  size?: number;
}

/** Stroke width in screen pixels, whatever the icon's drawing grid or rendered size. */
const STROKE_PX = 1.5;

/**
 * Shared frame for every icon: outline drawing in currentColor, decorative only.
 * `grid` is the viewBox the paths are drawn on; the stroke is scaled so it renders
 * at STROKE_PX at any `size`.
 */
function Icon({ size = 16, grid, children }: IconProps & { grid: number; children: ReactNode }): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={(STROKE_PX * grid) / size}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

// Toolbar icons are drawn on an 18-unit grid, sidebar and field icons on 16.

export function SidebarIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={18}>
      <rect x="2" y="3.5" width="14" height="11" rx="2.5" />
      <path d="M6.8 3.5v11" />
    </Icon>
  );
}

export function BackIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={18}>
      <path d="M11 4 6 9l5 5" />
    </Icon>
  );
}

export function ForwardIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={18}>
      <path d="m7 4 5 5-5 5" />
    </Icon>
  );
}

export function SearchIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <circle cx="7" cy="7" r="4.6" />
      <path d="M10.6 10.6 14 14" />
    </Icon>
  );
}

export function ClearIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="m3 3 10 10M13 3 3 13" />
    </Icon>
  );
}

/** Points down; rotate in CSS for other directions. */
export function ChevronIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M3.2 5.6 8 10.4l4.8-4.8" />
    </Icon>
  );
}

export function JishoIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={18}>
      <path d="M4.5 2.8h8a1.2 1.2 0 0 1 1.2 1.2v11.2H5.7a1.6 1.6 0 0 1 0-3.2h8" />
      <path d="M7.2 6.2h3.6M9 6.2v3.4" />
    </Icon>
  );
}

export function ExternalIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={18}>
      <path d="M8 4H5.3a1.8 1.8 0 0 0-1.8 1.8v6.9a1.8 1.8 0 0 0 1.8 1.8h6.9a1.8 1.8 0 0 0 1.8-1.8V10" />
      <path d="M10.5 3.5h4v4M14.5 3.5l-6 6" />
    </Icon>
  );
}

export function GearIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <circle cx="8" cy="8" r="2.1" />
      <path d="M8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2" />
    </Icon>
  );
}

export function AllIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
      <path d="M2.5 6.5h11M6.5 6.5v7" />
    </Icon>
  );
}

export function VocabIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M3 3.5h4a1.5 1.5 0 0 1 1 1.5v8a1.5 1.5 0 0 0-1-1.5H3zM13 3.5H9A1.5 1.5 0 0 0 8 5v8a1.5 1.5 0 0 1 1-1.5h4z" />
    </Icon>
  );
}

export function GrammarIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M3 4h10M3 8h6M3 12h8" />
      <circle cx="12.5" cy="8" r="1" />
    </Icon>
  );
}

export function SentenceIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M2.5 3.5h11V11h-6l-3 2.5V11h-2z" />
    </Icon>
  );
}

export function GuideIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M4 2.5h7.5a1 1 0 0 1 1 1v10H5a1.5 1.5 0 0 1 0-3h7.5" />
    </Icon>
  );
}

export function BookIcon({ size }: IconProps): JSX.Element {
  return (
    <Icon size={size} grid={16}>
      <path d="M3.5 2.5h8a1 1 0 0 1 1 1v10h-9z" />
      <path d="M6 2.5v11" />
    </Icon>
  );
}
