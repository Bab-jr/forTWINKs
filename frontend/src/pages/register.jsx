// @ts-check
import AuthPreview, { studentField } from '../AuthPreview'

const fields = [
  studentField,
  { name: 'name', label: 'Name', autoComplete: 'name', type: 'text', placeholder: 'Enter a sample full name' },
  { name: 'password', label: 'Password', autoComplete: 'new-password', type: 'password', placeholder: 'Choose a sample password' },
  { name: 'confirm', label: 'Confirm Password', autoComplete: 'new-password', type: 'password', placeholder: 'Re-enter your sample password' },
]

export default function Register() {
  return (
    <AuthPreview
      pageTitle="Register"
      heading="Register"
      fields={fields}
      submitLabel="Register"
      successMessage="Registration preview complete. No account was created."
      alternate={{ prompt: 'Already have an account?', href: '/login', label: 'Log in' }}
      validate={(values) => {
        if (!String(values.get('name') ?? '').trim()) {
          return { name: 'name', message: 'Enter a sample name.' }
        }
        if (values.get('password') !== values.get('confirm')) {
          return { name: 'confirm', message: 'The passwords don’t match.' }
        }
        return null
      }}
    />
  )
}
