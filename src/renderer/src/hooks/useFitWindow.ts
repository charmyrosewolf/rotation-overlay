import { useEffect, useRef } from 'react'

// Tells the window how tall the page is, now and whenever the body resizes. In a browser there
// is no window.overlay and nothing happens.
export function useFitWindow(): void {
  // outlives StrictMode's second effect run, so it does not resend
  const sent = useRef<number | undefined>(undefined)

  useEffect(() => {
    const overlay = window.overlay
    if (!overlay) return
    const send = () => {
      const height = Math.ceil(document.body.getBoundingClientRect().height)
      if (height === sent.current) return
      sent.current = height
      overlay.fit(height)
    }
    send()
    const observer = new ResizeObserver(send)
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [])
}
