// Magic UI Number Ticker, adapted for integer scores. See public/THIRD_PARTY_NOTICES.md.
import React, { useEffect, useRef } from 'react'
import { springValue } from 'motion'

export default function NumberTicker({ value }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!value || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const element = ref.current
    const score = springValue(0, { stiffness: 180, damping: 27 })
    element.textContent = '0'
    score.on('change', (n) => (element.textContent = Math.round(n)))
    score.set(value)
    return () => score.destroy()
  }, [value])

  return (
    <span ref={ref} aria-hidden="true">
      {value}
    </span>
  )
}
