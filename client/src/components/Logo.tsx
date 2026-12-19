/** The properties of the logo mark. */
export interface LogoProps {
  /** Extra classes, for size and colour. The mark takes the text colour. */
  className?: string;
}

/** The Randfolio mark: a roofline of rising towers, drawn in one colour. */
export function Logo({ className = 'h-9 w-8' }: LogoProps) {
  return (
    <svg aria-hidden="true" viewBox="150 108 300 340" className={className} fill="none">
      <g stroke="currentColor" strokeWidth="26" strokeLinejoin="miter" strokeMiterlimit="4">
        <path d="M171 438V295L225 214V438" />
        <path d="M267 438V176L300 141L332 176V438" />
        <path d="M374 438V246L428 300V438" />
      </g>
    </svg>
  );
}
