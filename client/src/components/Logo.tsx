/** Background options for the circular mark. `black` is white in dark mode, so it stays visible. */
export type LogoVariant = 'black' | 'brand';

/** The properties of the logo mark. */
export interface LogoProps {
  /** Background colour of the circle. Defaults to black. */
  variant?: LogoVariant;
  /** Classes for the mark. Replaces the default `size-10`, so include a size, e.g. `size-16`. */
  className?: string;
}

const backgrounds: Record<LogoVariant, string> = {
  black: 'bg-black text-white dark:bg-white dark:text-black',
  brand: 'bg-brand text-white',
};

/**
 * The RandFolio mark: a roofline of towers on a circle, white on black
 * (black on white in dark mode).
 * Falls back to 40px if no size class applies.
 */
export function Logo({ variant = 'black', className = 'size-10' }: LogoProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="60 50 480 480"
      fill="none"
      width="40"
      height="40"
      className={`shrink-0 rounded-full ${backgrounds[variant]} ${className}`}
    >
      <g stroke="currentColor" strokeWidth="26" strokeLinejoin="miter" strokeMiterlimit="4">
        <path d="M171 438V295L225 214V438" />
        <path d="M267 438V176L300 141L332 176V438" />
        <path d="M374 438V246L428 300V438" />
      </g>
    </svg>
  );
}
