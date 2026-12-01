import { LoaderCircle } from 'lucide-react'

export default function LoadingSpinner({
  label = 'Loading…',
}: {
  label?: string
}) {
  return (
    <div
      className="flex items-center justify-center gap-3 text-dark-blue"
      role="status"
      aria-live="polite"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-5 animate-spin text-orange-strong"
      />
      <span>{label}</span>
    </div>
  )
}
