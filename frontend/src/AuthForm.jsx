import { useEffect, useRef, useState } from 'react'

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
    if (hadError.current) setShake((n) => n + 1) // already visible, so shake
    hadError.current = true

    const timer = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(timer)
  }, [error])

  // current choice for each select field, defaulting to its first option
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
    <main className="min-h-dvh bg-base flex items-center justify-center p-4 sm:p-6">
      <title>{pageTitle}</title>

      <form
        className="w-full max-w-xl space-y-6 rounded-2xl p-2 sm:space-y-8 sm:p-10"
        aria-describedby="auth-notice"
        onSubmit={handleSubmit}
        onChange={() => {
          setError(null)
          setComplete(false)
        }}
      >
        {/* heading on the left, role switch button on the right */}
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <h1 className="text-3xl font-bold text-text sm:text-4xl">{pageTitle}</h1>

          {selectFields.map(({ name, label, options }) => {
            const current = options?.find((o) => o.value === choices[name]) ?? options?.[0]

            return (
              <div key={name}>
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
                  className="w-28 cursor-pointer rounded-2xl bg-mantle py-2.5 font-bold tracking-wide text-text shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-mantle),black_25%)] transition hover:brightness-90 active:translate-y-1 active:shadow-none sm:w-32 sm:py-3"
                >
                  {current?.label}
                </button>
              </div>
            )
          })}
        </div>

        <div className="space-y-4 sm:space-y-5">
          {inputFields.map(({ name, label, autoComplete, type }) => {
            const hasError = error?.name === name
            return (
              <input
                key={name}
                id={name}
                name={name}
                type={type}
                autoComplete={autoComplete}
                placeholder={label}
                required
                aria-label={label}
                aria-invalid={hasError || undefined}
                aria-describedby={hasError ? 'auth-error' : undefined}
                className={
                  'w-full rounded-xl bg-mantle px-4 py-3 text-lg font-semibold text-text ring-2 ' +
                  'placeholder:text-overlay-0 focus:outline-none focus:ring-lavender sm:text-xl ' +
                  (hasError ? 'ring-red' : 'ring-surface-0')
                }
              />
            )
          })}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full cursor-pointer rounded-2xl bg-green py-3 text-lg font-bold tracking-wide text-crust shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition hover:brightness-110 active:translate-y-1 active:shadow-none disabled:opacity-50 sm:text-xl"
        >
          {loading ? 'Please wait...' : submitLabel}
        </button>

        <div role="status">
          {complete && (
            <p className="rounded-lg border border-surface-0 bg-mantle px-4 py-3 font-semibold text-text">
              {successMessage}
            </p>
          )}
        </div>
      </form>

      {error && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] sm:bottom-40">
          <div className="pointer-events-auto w-full max-w-lg animate-toast-in motion-reduce:animate-none">
            <div
              key={shake}
              role="alert"
              className={
                'flex items-center gap-3 rounded-xl px-4 py-3 text-base font-semibold text-red ring-2 ring-red sm:text-lg ' +
                'bg-[color-mix(in_srgb,var(--color-red)_15%,var(--color-mantle))] ' +
                (shake > 0 ? 'animate-shake motion-reduce:animate-none' : '')
              }
            >
              <p className="flex-1">{error.message}</p>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss"
                className="cursor-pointer text-2xl leading-none opacity-70 hover:opacity-100"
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
