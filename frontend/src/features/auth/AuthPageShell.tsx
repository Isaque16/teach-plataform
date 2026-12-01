import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export default function AuthPageShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <main className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-slate-50 px-4 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 -top-32 size-80 rounded-full bg-orange-light/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 -right-20 size-96 rounded-full bg-sky-200/30 blur-3xl"
      />

      <section className="relative z-10 w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-dark-blue/5 sm:p-10">
        <Link
          to="/"
          className="mb-9 inline-flex items-center gap-2 text-2xl font-title text-dark-blue"
          aria-label="Teach home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-orange-strong text-lg text-white">
            t
          </span>
          teach
        </Link>

        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
          {eyebrow}
        </p>
        <h1 className="font-title text-3xl text-dark-blue sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 leading-7 text-blue-gray">{description}</p>

        <div className="mt-8">{children}</div>
      </section>
    </main>
  )
}
