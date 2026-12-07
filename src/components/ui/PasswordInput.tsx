import { forwardRef, useState, type InputHTMLAttributes } from 'react'

/**
 * Password input with an embedded show/hide toggle. Identical styling to the
 * base Input (same border, radius, focus ring) plus an absolute-positioned
 * eye button on the right that never submits the form.
 */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function PasswordInput({ className = '', ...rest }, ref) {
  const [visible, setVisible] = useState(false)

  const toggle = () => {
    setVisible((v) => !v)
  }

  return (
    <div className="relative">
      <input
        ref={ref}
        type={visible ? 'text' : 'password'}
        className={`w-full rounded-xl border border-forest-200 bg-white px-3.5 py-2.5 pr-12 text-sm text-forest-950 placeholder:text-forest-300 focus:border-forest-500 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-forest-500/30 transition ${className}`}
        {...rest}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-forest-500 transition hover:text-forest-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-500"
        tabIndex={0}
      >
        {visible ? (
          // Eye-off (password currently visible)
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          // Eye (password hidden)
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  )
})
