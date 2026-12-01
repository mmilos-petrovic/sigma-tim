import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MenuIcon } from './icons'

/**
 * The menu in the header of a student and of a parent, where the buttons of the header go so that it fits one line on a
 * phone. Its items are links and buttons with an icon and the words next to it; a click on one closes it, and so does a click
 * outside it or Escape. `dot` marks the menu button when something in it wants the person's attention.
 */
export function HeaderMenu({ dot = false, children }: { dot?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div className="menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="button button--secondary button--icon menu__button"
        aria-label="Meni"
        title="Meni"
        aria-expanded={open}
        aria-controls="header-menu"
        onClick={() => setOpen((was) => !was)}
      >
        <MenuIcon />
        {dot && <span className="menu__dot" aria-hidden="true" />}
      </button>
      {open && (
        // a click on an item (a link, a button) closes the menu
        <nav
          id="header-menu"
          className="menu__list"
          aria-label="Meni"
          onClick={() => setOpen(false)}
        >
          {children}
        </nav>
      )}
    </div>
  )
}
