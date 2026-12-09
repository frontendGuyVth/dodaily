"use client"

import { Plus, X } from "lucide-react"
import { useId, useRef, useState, type ReactNode } from "react"

export function CreateDialog({ title, children }: { title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [open, setOpen] = useState(false)
  function saving() {
    return Boolean(dialog.current?.querySelector('form[aria-busy="true"]'))
  }
  return <div className="create-entry">
    <button type="button" className="action" aria-haspopup="dialog" onClick={() => {
      setOpen(true)
      dialog.current?.showModal()
    }}><Plus size={17} aria-hidden="true" />{title}</button>
    <dialog ref={dialog} className="create-dialog" aria-labelledby={heading}
      onCancel={event => { if (saving()) event.preventDefault() }} onClose={() => setOpen(false)}>
      <header><h2 id={heading}>{title}</h2>
        <button type="button" className="quiet" aria-label="Close dialog" onClick={() => { if (!saving()) dialog.current?.close() }}>
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {open && children}
    </dialog>
  </div>
}
