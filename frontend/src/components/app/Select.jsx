import React, { Children, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

const GAP = 4
const EDGE = 8

// Used like a <select>, with <option> children and an onChange that reads event.target.value.
// The browser draws its own list for a real one, and that can't be made to match the rest.
function Select({ value, onChange, children, className = 'ap-input', name, ...rest }) {
  const options = Children.toArray(children).map(({ props }) => {
    const label = [].concat(props.children).join('')
    return { label, value: String(props.value ?? label) }
  })
  const chosen = Math.max(0, options.findIndex((option) => option.value === String(value)))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(chosen)
  const button = useRef(null)
  const list = useRef(null)
  const typed = useRef({ text: '', at: 0 })
  const id = useId()

  const show = () => {
    setActive(chosen)
    setOpen(true)
  }

  const choose = (index) => {
    setOpen(false)
    if (index !== chosen) onChange({ target: { name, value: options[index].value } })
  }

  // The list goes in the browser's top layer, so nothing it sits inside can cut it off.
  useLayoutEffect(() => {
    if (!open) return undefined
    const menu = list.current
    menu.showPopover?.()

    const place = () => {
      const at = button.current.getBoundingClientRect()
      const below = window.innerHeight - at.bottom - GAP - EDGE
      const above = at.top - GAP - EDGE
      menu.style.minWidth = `${at.width}px`
      menu.style.maxHeight = ''
      const up = menu.offsetHeight > below && above > below
      menu.style.maxHeight = `${Math.min(up ? above : below, 352)}px`
      menu.style.left = `${Math.max(EDGE, Math.min(at.left, document.documentElement.clientWidth - menu.offsetWidth - EDGE))}px`
      menu.style.top = `${up ? at.top - GAP - menu.offsetHeight : at.bottom + GAP}px`
    }
    const onScroll = (event) => event.target !== menu && place()
    const onPointerDown = (event) => {
      if (!menu.contains(event.target) && !button.current.contains(event.target)) setOpen(false)
    }

    place()
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open])

  useEffect(() => {
    if (open) list.current.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const find = (key) => {
    const now = Date.now()
    const text = (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase()
    typed.current = { text, at: now }
    // Pressing one letter again moves on to the next match.
    const from = text.length === 1 ? active + 1 : active
    const order = options.map((_, i) => (from + i) % options.length)
    const match = order.find((i) => options[i].label.toLowerCase().startsWith(text))
    if (match !== undefined) setActive(match)
  }

  const onKeyDown = (event) => {
    const { key } = event
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault()
        show()
      }
      return
    }
    if (key === 'Tab') {
      choose(active)
      return
    }
    const last = options.length - 1
    if (key === 'ArrowDown') setActive(Math.min(active + 1, last))
    else if (key === 'ArrowUp') setActive(Math.max(active - 1, 0))
    else if (key === 'Home') setActive(0)
    else if (key === 'End') setActive(last)
    else if (key === 'Enter' || (key === ' ' && Date.now() - typed.current.at > 700)) choose(active)
    else if (key === 'Escape') setOpen(false)
    else if (key.length === 1) find(key)
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <>
      <button
        {...rest}
        ref={button}
        type="button"
        role="combobox"
        name={name}
        className={`${className} ap-select`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span>{options[chosen]?.label}</span>
        {/* As wide as the longest choice, so it doesn't change size when you pick another. */}
        <span className="ap-select-room" aria-hidden="true">{options.map((option) => <i key={option.value} data-label={option.label} />)}</span>
      </button>
      {open && (
        // Without preventDefault, a press here would move the focus, and a <label> around us would open the list again.
        <ul ref={list} id={`${id}-list`} popover="manual" role="listbox" className="ap-options" onMouseDown={(event) => event.preventDefault()} onClick={(event) => event.preventDefault()}>
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === chosen}
              className={index === active ? 'is-active' : undefined}
              onMouseMove={() => index !== active && setActive(index)}
              onClick={() => choose(index)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Select
