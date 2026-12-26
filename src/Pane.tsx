import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

interface PaneProps {
  label: string
  value: string
  /** Makes the pane editable and adds a clear button. Without it the pane only shows its value. */
  onChange?: (value: string) => void
  placeholder: string
  /** A few words about the value, shown beside the label. */
  note?: string
  /** Whether the value has changed since the note was written. */
  isNoteStale?: boolean
  /** What is wrong with the value, if anything. */
  error?: string | null
  /** Progress from 0 to 1 while a new value and note are being worked out. */
  progress?: number | null
  /** Adds a copy button with this name. */
  copyLabel?: string
  /** More buttons. */
  children?: ReactNode
}

/** One side of a conversion: a text field with its label, a note and its buttons on top. */
export function Pane({
  label,
  value,
  onChange,
  placeholder,
  note,
  isNoteStale = false,
  error,
  progress = null,
  copyLabel,
  children,
}: PaneProps) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const isBusy = progress !== null

  function clear() {
    onChange?.('')
    field.current?.focus() // ready for typing something new
  }

  return (
    <div className="pane">
      <div className="pane-top">
        <label htmlFor={id}>{label}</label>
        <div className="pane-status">
          <span className="pane-note" data-stale={isNoteStale || isBusy || undefined}>
            {note}
          </span>
          {isBusy && (
            <span className="pane-progress">
              <progress value={progress} aria-label={`Working on the ${label}`} />{' '}
              {Math.floor(progress * 100)}%
            </span>
          )}
        </div>
        <div className="pane-buttons">
          {onChange && (
            <button type="button" disabled={!value} onClick={clear}>
              Clear
            </button>
          )}
          {copyLabel && (
            <CopyButton
              label={copyLabel}
              value={value}
              disabled={isBusy || !value}
              selectField={() => field.current?.select()}
            />
          )}
          {children}
        </div>
      </div>
      <textarea
        id={id}
        ref={field}
        value={value}
        placeholder={placeholder}
        readOnly={!onChange}
        spellCheck={false}
        aria-busy={isBusy}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange?.(event.target.value)}
      />
      {error && (
        <p role="alert" id={`${id}-error`} className="pane-error">
          {error}
        </p>
      )}
    </div>
  )
}

interface CopyButtonProps {
  label: string
  value: string
  disabled: boolean
  selectField: () => void
}

function CopyButton({ label, value, disabled, selectField }: CopyButtonProps) {
  const [outcome, setOutcome] = useState<string | null>(null)

  useEffect(() => {
    if (!outcome) return
    const timer = setTimeout(() => setOutcome(null), 2000)
    return () => clearTimeout(timer)
  }, [outcome])

  async function copy() {
    try {
      // Not the field's own text, because fields turn every \r\n into \n.
      await navigator.clipboard.writeText(value)
      setOutcome('Copied')
    } catch {
      // Browsers hide the clipboard from pages opened over plain HTTP from another machine.
      selectField() // some browsers only copy when something is selected
      setOutcome(runCopyCommand(value) ? 'Copied' : 'Copy failed')
    }
  }

  return (
    <button type="button" disabled={disabled} onClick={copy}>
      <span aria-live="polite">{outcome ?? label}</span>
    </button>
  )
}

/**
 * Copies `text` with the browser's own copy command, and returns whether that worked. Left alone, the
 * command would copy the selected field, where every \r\n and \r has become \n.
 */
function runCopyCommand(text: string): boolean {
  let isHandedOver = false
  function onCopy(event: ClipboardEvent) {
    if (!event.clipboardData) return
    event.clipboardData.setData('text/plain', text)
    event.preventDefault() // so that the selection does not replace it
    isHandedOver = true
  }
  document.addEventListener('copy', onCopy)
  const isCopied = document.execCommand('copy')
  document.removeEventListener('copy', onCopy)
  return isCopied && isHandedOver
}
