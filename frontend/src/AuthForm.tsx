import { useState, type SubmitEvent } from 'react'
import { studentField } from './authFields.js'

type FieldError = { name: string; message: string }
type Field = (typeof studentField) & { options?: { value: string; label: string }[] }
type AuthFormProps = {
  pageTitle: string
  heading: string
  fields: Field[]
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

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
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
    <title>{`${pageTitle}`}</title>
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">

      <form
        className="w-full max-w-sm bg-white p-8 rounded-lg shadow space-y-4"
        aria-describedby="auth-notice"
        onSubmit={handleSubmit}

        onChange={() => {
          setError(null);
          setComplete(false);
        }}
      >
        <h1 className="text-2xl font-semibold text-gray-900">{pageTitle}</h1>

        {error && <p role="alert" className="text-sm text-red-600">{error.message}</p>}

        {fields.map(({ name, label, autoComplete, type, placeholder, options }) => (

          <div key={name} className="space-y-1">
            {/* <label htmlFor={name} className="text-sm">{label}</label> */}
            { type === "select" ? (
              <select
                id={name}
                name={name}

                required
                aria-invalid={ error?.name === name || undefined }
                aria-describedby={ error?.name === name ? 'auth-error' : undefined }

                defaultValue={options?.[0]?.value}

                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {options?.map(o => (<option key={o.value} value={o.value}>{o.label}</option>))}
              </select>
            ) : (
              <input
                id={name}
                name={name}
                type={type}
                autoComplete={autoComplete}
                placeholder={label}

                required
                aria-invalid={ error?.name === name || undefined }
                aria-describedby={ error?.name === name ? 'auth-error' : undefined }

                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>

        ))}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-green-600 text-white rounded py-2 font-medium hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? 'Please wait...' : submitLabel}
        </button>

        <div role="status">
          {complete && <p className="rounded-lg border border-line bg-[#eef3ff] px-3.5 py-3 text-sm font-semibold text-ink">{successMessage}</p>}
        </div>
      </form>
    </div>
  </main>
  )
}
