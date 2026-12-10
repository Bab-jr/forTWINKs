import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

export default function AuthForm({ pageTitle, heading, fields, submitLabel, successMessage, alternate, onSubmit, validate }) {
  const [error, setError] = useState(null)
  const [complete, setComplete] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectFields = fields.filter((f) => f.type === 'select')
  const inputFields = fields.filter((f) => f.type !== 'select')

  const [shake, setShake] = useState(0)
  const hadError = useRef(false)

  useEffect(() => {
    if (!error) {
      hadError.current = false
      setShake(0)
      return
    }
    if (hadError.current) setShake((n) => n + 1)
    hadError.current = true

    const timer = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(timer)
  }, [error])

  const [choices, setChoices] = useState(() =>
    Object.fromEntries(selectFields.map((f) => [f.name, f.options?.[0]?.value]))
  )

  async function handleSubmit(event) {
    event.preventDefault()

    const form = event.currentTarget
    const data = new FormData(form)

    const invalidField = !String(data.get('student') ?? '').trim()
      ? { name: 'student', message: 'Enter your student number.' }
      : validate?.(data) ?? null

    if (invalidField) {
      setError(invalidField)
      const input = form.elements.namedItem(invalidField.name)
      if (input instanceof HTMLInputElement) input.focus()
      return
    }
    setLoading(true)

    try {
      await onSubmit(data)
      setError(null)

      form.reset()
      setComplete(true)
    } catch (submitError) {
      setError({
        name: 'form',
        message: submitError instanceof Error ? submitError.message : 'Something went wrong. Please try again.',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="app-background relative flex min-h-dvh flex-col items-center justify-center gap-5 bg-crust p-3 sm:p-6 lg:gap-0">
      <title>{pageTitle}</title>

      <form
        className="animate-page-in motion-reduce:animate-none w-full max-w-md space-y-12 rounded-2xl bg-base p-10 ring-2 ring-surface-0 sm:space-y-12 sm:p-10"
        aria-describedby="auth-notice"
        onSubmit={handleSubmit}
        onChange={() => {
          setError(null)
          setComplete(false)
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-text sm:text-3xl">{pageTitle}</h1>

          {selectFields.map(({ name, label, options }) => {
            const current = options?.find((o) => o.value === choices[name]) ?? options?.[0]

            return (
              <div key={name} className="ml-auto">
                <input type="hidden" name={name} value={choices[name] ?? ''} />

                <button
                  type="button"
                  aria-label={`${label}: ${current?.label}. Click to switch.`}
                  onClick={() => {
                    const index = options.findIndex((o) => o.value === choices[name])
                    const next = options[(index + 1) % options.length]
                    setChoices((c) => ({ ...c, [name]: next.value }))
                    setError(null)
                    setComplete(false)
                  }}
                  // className="w-24 cursor-pointer rounded-xl bg-surface-0 py-2 text-sm font-bold tracking-wide text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none sm:w-28 sm:py-2.5"
                  className="w-24 cursor-pointer rounded-xl bg-surface-0 py-2 text-sm font-bold tracking-wide text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none sm:w-28 sm:py-2.5"
                >
                  {current?.label}
                </button>
              </div>
            )
          })}
        </div>

        <div className="flex flex-col gap-5 sm:gap-6">
          {inputFields.map(({ name, label, autoComplete, type, max_len }) => {
            const hasError = error?.name === name
            return (
              <input
                key={name}
                id={name}
                name={name}
                type={type}
                autoComplete={autoComplete}
                placeholder={label}
                maxLength={max_len}
                required
                aria-label={label}
                aria-invalid={hasError || undefined}
                aria-describedby={hasError ? 'auth-error' : undefined}
                className={
                  'w-full rounded-xl bg-base px-4 py-2.5 font-semibold text-text ring-2 ' +
                  'placeholder:text-overlay-0 focus:outline-none focus:ring-lavender sm:text-lg ' +
                  (hasError ? 'ring-red' : 'ring-surface-1')
                }
              />
            )
          })}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full cursor-pointer rounded-xl bg-green py-2.5 text-base font-bold tracking-wide shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none disabled:opacity-50 sm:text-lg"
        >
          {loading ? 'Please wait...' : submitLabel}
        </button>

        {complete && (
          <p
            role="status"
            className="rounded-lg border border-surface-0 bg-mantle px-4 py-3 text-sm font-semibold text-text"
          >
            {successMessage}
          </p>
        )}
      </form>

      {alternate && (
        <div className="animate-page-in motion-reduce:animate-none flex items-center gap-3 top-10">
          <span className="text-xs font-semibold text-subtext-0 sm:text-sm">
            {alternate.prompt}
          </span>
          <Link
            to={alternate.href}
            className="rounded-xl bg-surface-0 px-4 py-2 text-sm font-bold tracking-wide text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-surface-0),black_30%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none"
          >
            {alternate.label}
          </Link>
        </div>
      )}

      {error && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] sm:bottom-25">
          <div className="pointer-events-auto w-full max-w-md animate-toast-in motion-reduce:animate-none">
            <div
              key={shake}
              role="alert"
              className={
                'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold text-red ring-2 bg-flamingo ring-red' +
                'bg-[color-mix(in_srgb,var(--color-red)_15%,var(--color-mantle))] ' +
                (shake > 0 ? 'animate-shake motion-reduce:animate-none' : '')
              }
            >
              <p className="flex-1">{error.message}</p>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss"
                className="cursor-pointer text-xl leading-none opacity-70 hover:opacity-100"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
