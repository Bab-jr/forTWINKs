import { useState } from 'react'

export default function AuthForm({ pageTitle, heading, fields, submitLabel, successMessage, alternate, onSubmit, validate }) {
  const [error, setError] = useState(null)
  const [complete, setComplete] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectFields = fields.filter((f) => f.type === 'select')
  const inputFields = fields.filter((f) => f.type !== 'select')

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

    setError(null)
    setLoading(true)

    try {
      await onSubmit(data)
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
    <main className="min-h-dvh bg-base flex items-center justify-center p-6">
      <title>{pageTitle}</title>

      <form
        className="w-full max-w-xl space-y-8 rounded-2xl p-10"
        aria-describedby="auth-notice"
        onSubmit={handleSubmit}
        onChange={() => {
          setError(null)
          setComplete(false)
        }}
      >
        {/* heading on the left, role switch button on the right */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-4xl font-bold text-text">{pageTitle}</h1>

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
                  className={
                    "w-32 rounded-2xl bg-mantle py-3 text-text cursor-pointer font-bold tracking-wide shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-mantle),black_25%)] transition active:translate-y-1 active:shadow-none hover:brightness-90"
                  }
                >
                  {current?.label}
                </button>
              </div>
            )
          })}
        </div>

        {error && <p role="alert" className="text-base">{error.message}</p>}

        <div className="space-y-5">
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
                className='w-full font-semibold rounded-xl ring-2 bg-mantle ring-surface-0 mb-5 px-4 py-3 text-xl text-text placeholder:text-overlay-0 focus:outline-none focus:ring-2 focus:ring-lavender'
              />
            )
          })}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-green py-3 text-xl text-base cursor-pointer font-bold tracking-wide shadow-[0_4px_0_0_color-mix(in_srgb,var(--color-green),black_25%)] transition active:translate-y-1 active:shadow-none hover:brightness-110 "
        >
          {loading ? 'Please wait...' : submitLabel}
        </button>

        <div role="status">
          {complete && (
            <p className="rounded-lg border border-surface-0 bg-base px-4 py-3 font-semibold text-base">
              {successMessage}
            </p>
          )}
        </div>
      </form>
    </main>
  )
}
