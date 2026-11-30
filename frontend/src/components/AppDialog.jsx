import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

export default function AppDialog({ title, onClose, busy = false, children }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const previous = document.activeElement
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => {
      dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="app-dialog"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className="dialog-heading">
        <h3 id={id}>{title}</h3>
        <button
          className="button button-secondary button-small"
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={busy}
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
