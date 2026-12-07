export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 font-display ${className}`}>
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="#1B4332" />
        <path
          d="M8 19c0-5 3-9 10-10-1 7-4 10-8 10.5L8 19Z"
          fill="#4ADE80"
        />
        <path d="M8 19c2.5-.5 5-2 7-5" stroke="#FAF6EF" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="text-xl font-extrabold tracking-tight text-forest-700">BERKAT</span>
    </span>
  )
}
