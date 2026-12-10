// @ts-check
import { useNavigate } from 'react-router-dom'
import { apiFetch as fetch } from '../api.js'
import AuthForm from '../AuthForm.jsx'
import { studentField } from '../authFields.js'

const fields = [
  studentField,
  { name: 'name', label: 'Name', autoComplete: 'name', type: 'text', placeholder: 'Enter a sample full name' },
  { name: 'email', label: 'Email', autoComplete: 'email', type: 'email', placeholder: 'name@up.edu.ph' },
  { name: 'password', label: 'Password', autoComplete: 'new-password', type: 'password', placeholder: 'Choose a sample password' },
  { name: 'confirm', label: 'Confirm Password', autoComplete: 'new-password', type: 'password', placeholder: 'Re-enter your sample password' },
]

export default function Register() {
  const navigate = useNavigate()

  return (
    <AuthForm
      pageTitle="Register"
      heading="Register"
      submitLabel="Register"

      fields={fields}

      successMessage="Registration successful. Redirecting to your dashboard..."
      alternate={{ prompt: 'Already have an account?', href: '/login', label: 'Log in' }}

      onSubmit={async (/** @type {FormData} */ values) => {

        const response = await fetch('/api/auth/register/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            student_number: String(values.get('student') ?? '').trim(),
            name: String(values.get('name') ?? '').trim(),
            email: String(values.get('email') ?? '').trim(),
            password: String(values.get('password') ?? ''),
            password_confirm: String(values.get('confirm') ?? ''),
          }),
        })

        const data = await response.json()

        if (!response.ok) {
          const firstError = Object.values(data)
            .flat()
            .find((message) => typeof message === 'string')

          throw new Error(firstError || 'Registration failed. Please check your details.')
        }

        localStorage.setItem('access', data.access)
        localStorage.setItem('refresh', data.refresh)
        navigate('/student-dashboard', { replace: true })

      }}

      validate={(/** @type {FormData} */ values) => {

        if (!String(values.get('name') ?? '').trim()) {
          return { name: 'name', message: 'Enter your name.' }
        }
        if (!/^[^\s@]+@up\.edu\.ph$/i.test(String(values.get('email') ?? '').trim())) {
          return { name: 'email', message: 'Use your @up.edu.ph email address.' }
        }
        if (values.get('password') !== values.get('confirm')) {
          return { name: 'confirm', message: 'The passwords don’t match.' }
        }

        return null
      }}
    />
  )
}
