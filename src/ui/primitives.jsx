// Adapted from shadcn/ui's New York registry. Keep native elements for
// the gesture keyboard and hit testing. See public/THIRD_PARTY_NOTICES.md.
import React from 'react'
import { animate } from 'motion/mini'
import './primitives.css'

const variants = { default: 'primary', outline: 'subtle', ghost: '' }

export function Button({
  variant = 'default',
  size = 'default',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={[variants[variant], size === 'icon' && 'icon', className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  )
}

export function IconButton({ icon: Icon, name, active, ...props }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={active ? 'active' : ''}
      aria-pressed={active}
      aria-label={name}
      title={name}
      {...props}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

export function Input(props) {
  return <input data-slot="input" {...props} />
}

export function Textarea(props) {
  return <textarea data-slot="textarea" {...props} />
}

export function Card(props) {
  return <div data-slot="card" {...props} />
}

// Stable React 19 callback refs animate only newly mounted UI, never the canvas.
function enter(transform, duration) {
  return (element) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const controls = animate(
      element,
      { opacity: [0, 1], transform: [transform, 'none'] },
      { duration, ease: [0.22, 1, 0.36, 1] },
    )
    return () => controls.cancel()
  }
}

export const enterPanel = enter('translateX(-12px)', 0.22)
export const enterDialog = enter('scale(0.98) translateY(5px)', 0.18)
export const enterContent = enter('translateY(5px)', 0.18)
