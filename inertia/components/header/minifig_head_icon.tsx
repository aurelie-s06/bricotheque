/**
 * A minifig head (stud, round head with a smile, neck), drawn like the
 * lucide icons: 24 × 24, stroke in the current colour.
 */
export default function MinifigHeadIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="2" width="6" height="3" rx="1" />
      <rect x="4.5" y="5" width="15" height="13" rx="4.5" />
      <path d="M8.5 18v2.5a.5.5 0 0 0 .5.5h6a.5.5 0 0 0 .5-.5V18" />
      <path d="M9.5 10.5v.5M14.5 10.5v.5" strokeWidth="2.5" />
      <path d="M9 13.75c1.7 1.5 4.3 1.5 6 0" />
    </svg>
  )
}
