import { useState, type FormEvent } from 'react'
import { studentField } from './authFields.js'

type FieldError = { name: string; message: string }
type AuthFormProps = {
  pageTitle: string
  heading: string
  fields: (typeof studentField)[]
  submitLabel: string
  successMessage: string
  alternate: { prompt: string; href: string; label: string }
  onSubmit: (values: FormData) => Promise<void>
  validate?: (values: FormData) => FieldError | null
}

export default function AuthForm({ pageTitle, heading, fields, submitLabel, successMessage, alternate, onSubmit, validate }: AuthFormProps) {
  const [error, setError] = useState<FieldError | null>(null)
  const [complete, setComplete] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
    <main className="min-h-dvh bg-[#f3f6fc]">
      <title>{`${pageTitle} | Student Portal`}</title>
      <div className="shell py-5 sm:py-9">
        <a href="/" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-muted hover:text-electric"><span aria-hidden="true">←</span> Back to home</a>
        <div className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-white shadow-[0_16px_45px_-30px_#223c7140] md:grid-cols-[.88fr_1.12fr]">
          <div className="relative isolate overflow-hidden bg-[#0b1740] px-6 py-8 text-white sm:px-10 md:min-h-[590px] md:px-11 md:py-12">
            <svg aria-hidden="true" viewBox="0 0 480 480" className="pointer-events-none absolute right-0 bottom-0 -z-10 hidden w-full max-w-[520px] md:block" fill="none">
              <defs>
                <linearGradient id="portal-threads" x1="35" x2="465" y1="424" y2="144" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#2c55f4" /><stop offset=".47" stopColor="#8ebaff" /><stop offset="1" stopColor="#3157f2" />
                </linearGradient>
                <pattern id="portal-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M0 32V0h32" stroke="#91aaff" strokeOpacity=".13" />
                </pattern>
              </defs>
              <path d="M0 140h480v340H0z" fill="url(#portal-grid)" />
              {Array.from({ length: 22 }, (_, i) => (
                <path key={i} d={`M-28 ${443 + i * 5} C ${118 + i * 5} ${412 - i * 4}, ${128 + i * 6} ${218 - i * 5}, ${307 + i * 4} ${225 - i * 2} S ${463 + i * 5} ${202 - i * 4}, 508 ${96 + i * 3}`} stroke="url(#portal-threads)" strokeWidth={i % 7 === 0 ? 1.8 : 1} />
              ))}
            </svg>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#6e8dd9] bg-[#112356] px-3 py-1.5 text-xs font-extrabold tracking-[.12em] text-[#dce7ff]">
              <span className="size-1.5 rounded-full bg-[#91b5ff]" /> STUDENT PORTAL
            </div>
            <p className="mt-5 max-w-sm text-3xl leading-tight font-bold tracking-[-.055em] sm:text-4xl lg:text-5xl">Student access</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#dce7ff] sm:text-base">Create your student account to access the portal.</p>
          </div>

          <div className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
            <div className="w-full max-w-[400px]">
              <h1 className="text-3xl font-bold tracking-[-.055em] sm:text-4xl">{heading}</h1>
              <p id="auth-notice" className="mt-3 text-sm leading-relaxed text-muted">Create an account to access the student portal.</p>

              <form className="mt-6 space-y-4" aria-describedby="auth-notice" onSubmit={handleSubmit} onChange={() => { setError(null); setComplete(false) }}>
                {fields.map(({ name, label, autoComplete, type, placeholder }) => (
                  <div key={name} className="space-y-1.5">
                    <label className="block text-sm font-bold" htmlFor={name}>{label}</label>
                    <input id={name} name={name} type={type} autoComplete={autoComplete} placeholder={placeholder} required aria-invalid={error?.name === name || undefined} aria-describedby={error?.name === name ? 'auth-error' : undefined} className="min-h-12 w-full rounded-lg border border-[#8595b1] bg-white px-3.5 text-base text-ink placeholder:text-muted" />
                  </div>
                ))}
                {error && <p id="auth-error" role="alert" className="text-sm font-semibold text-[#a51e32]">{error.message}</p>}
                <button type="submit" disabled={loading} className="action w-full cursor-pointer py-2 rounded-xl bg-blue-600 text-white hover:bg-[#163dc9] disabled:cursor-wait disabled:opacity-60">
                  {loading ? 'Please wait...' : submitLabel} {!loading && <span aria-hidden="true">→</span>}
                </button>
                <div role="status">
                  {complete && <p className="rounded-lg border border-line bg-[#eef3ff] px-3.5 py-3 text-sm font-semibold text-ink">{successMessage}</p>}
                </div>
              </form>

              <p className="mt-2 border-t border-line pt-2 text-sm text-muted">
                {alternate.prompt}{' '}
                <a href={alternate.href} className="inline-flex min-h-11 items-center rounded-sm font-bold text-electric underline-offset-4 hover:underline">{alternate.label}</a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
