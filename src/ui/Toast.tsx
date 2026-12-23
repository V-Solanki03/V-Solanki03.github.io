import { useToast } from '@/lib/toast'

export function Toast() {
  const { id, text } = useToast()
  return (
    <div className="toast" role="status" aria-live="polite" data-show={text ? true : undefined}>
      <span key={id}>{text}</span>
    </div>
  )
}
