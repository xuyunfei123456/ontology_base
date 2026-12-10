import type { SVGProps } from 'react'

interface AccentureIconProps extends SVGProps<SVGSVGElement> {
  size?: number
}

/**
 * Official Accenture ">" brand icon imported from Accenture icon.svg
 */
export function AccentureIcon({ size = 24, className = '', ...props }: AccentureIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill="none"
      viewBox="0 0 30 30"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      {...props}
    >
      <path
        fill="#a100ff"
        d="M5 19.3455L16.6774 15.0041L5 10.441V4.39999L25 12.4547V17.4648L5 25.5581V19.3455Z"
      />
    </svg>
  )
}
