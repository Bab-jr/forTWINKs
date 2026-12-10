import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthForm from '../AuthForm'
import { studentField } from '../authFields.js'
import { apiFetch as fetch } from "../api.js";

const fields = [
  {
    name: 'role',
    label: 'role',
    autoComplete: 'off',
    type: 'select',
    options: [
      { value: 'student', label: 'Student' },
      { value: 'admin', label: 'Admin' },
    ]
  },

  studentField,

  {
    name: 'password',
    label: 'Password',
    autoComplete: 'your-password',
    type: 'password',
    placeholder: 'Choose a sample password'
  },
]

export default function Login() {
  const navigate = useNavigate()

  return (
    <AuthForm
      pageTitle="Login"
      heading="Login"
      submitLabel="Login"

      fields={fields}

      successMessage="Logged In..."
      alternate={{ prompt: "No account yet?", href: '/register', label: 'Register' }}

      onSubmit={async (values) => {

        const response = await fetch("/api/auth/login/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_number: String(values.get('student') ?? '').trim(),
            password: String(values.get('password') ?? ''),
            role: String(values.get('role') ?? '')
          }),
        });

        const data = await response.json().catch(() => null)

          if (response.status === 401)
            throw new Error("Invalid student number, password, or selected role.");

          if (!response.ok) {
            const firstError =
              data && typeof data === 'object'
                ? Object.values(data).flat().find((m) => typeof m === 'string')
                : null

            throw new Error(firstError || 'Something went wrong. Try again.')
          }

          const { access, refresh, user } = data
          localStorage.setItem("access", access);
          localStorage.setItem("refresh", refresh);

          navigate(user.is_superuser ? "/admin-dashboard" : "/student-dashboard", {
            replace: true,
          });
        }}
    />
  )
}
