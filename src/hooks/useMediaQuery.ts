import { useEffect, useState } from "react"

/**
 * Hook to detect media query matches
 *
 * Uses isMounted pattern to avoid hydration mismatch:
 * - Server: returns false
 * - Client initial render: returns false (matches server)
 * - Client after mount: returns actual media query result
 */
const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)

    const media = window.matchMedia(query)

    // Set initial value
    setMatches(media.matches)

    // Listen for changes
    const listener = (e: MediaQueryListEvent) => setMatches(e.matches)
    media.addEventListener("change", listener)

    return () => media.removeEventListener("change", listener)
  }, [query])

  // Return false during SSR and initial hydration to match server
  return isMounted ? matches : false
}

export default useMediaQuery
