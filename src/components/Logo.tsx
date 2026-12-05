export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="AzyMusic"
    >
      <defs>
        <linearGradient id="azy-logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#azy-logo-gradient)" />
      <circle cx="32" cy="32" r="24" fill="#0b0b10" />
      <circle
        cx="32"
        cy="32"
        r="17"
        fill="none"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1"
      />
      <circle cx="32" cy="32" r="10" fill="url(#azy-logo-gradient)" />
      <circle cx="32" cy="32" r="3" fill="#0b0b10" />
    </svg>
  );
}
