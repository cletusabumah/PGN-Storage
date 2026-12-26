import { useState } from 'react'
import { flushSync } from 'react-dom'

const root = document.documentElement

/** Switches between light and dark. index.html picks the theme that the page starts with. */
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(root.dataset.theme === 'dark')

  function toggle() {
    const theme = isDark ? 'light' : 'dark'
    const apply = () => {
      root.dataset.theme = theme
      flushSync(() => setIsDark(!isDark)) // the wipe needs the finished page right away
    }
    // The browser takes a picture before and after, and styles.css wipes from one to the other.
    if (document.startViewTransition) document.startViewTransition(apply)
    else apply()
    try {
      localStorage.setItem('pgn-storage-theme', theme)
    } catch {
      // Storage can be blocked. Then the choice lasts until the page is closed.
    }
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {isDark ? (
          <>
            <circle cx="12" cy="12" r="4.5" />
            <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" />
          </>
        ) : (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  )
}
