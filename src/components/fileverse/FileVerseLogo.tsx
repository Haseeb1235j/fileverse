// FileVerse logo mark — an "F" monogram with a folded page corner.
// Renders in currentColor (white on the brand gradient tile), so it inherits
// whatever color its container sets. Drop it inside the gradient logo tiles.

export function FileVerseMark({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      className={className}
      role="img"
      aria-label="FileVerse"
    >
      {/* vertical stem */}
      <rect x="70" y="56" width="26" height="92" rx="9" fill="currentColor" />
      {/* top bar with a chamfered (folded) top-right corner */}
      <path d="M70 56 L130 56 L148 74 L148 82 L70 82 Z" fill="currentColor" />
      {/* page-fold accent */}
      <path d="M130 56 L148 74 L130 74 Z" fill="currentColor" fillOpacity="0.45" />
      {/* middle bar */}
      <rect x="70" y="94" width="52" height="22" rx="9" fill="currentColor" />
    </svg>
  )
}
