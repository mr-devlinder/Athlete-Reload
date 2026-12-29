import { useEffect } from 'react'

// Tint the phone's browser bar to match the page. The first theme-color tag wins,
// so this overrides the app theme's tag only while the public page is open.
export function useBrowserTint(color) {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = color
    document.head.prepend(meta)
    return () => meta.remove()
  }, [color])
}
