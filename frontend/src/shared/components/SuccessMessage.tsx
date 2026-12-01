export default function SuccessMessage({
  message,
  className = '',
}: {
  message: string
  className?: string
}) {
  return (
    <p
      role="status"
      className={`rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ${className}`}
    >
      {message}
    </p>
  )
}
