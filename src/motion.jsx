/**
 * THE i-CAPITAL AFRICA INSTITUTE — LIQUID MOTION ENGINE
 * Zero-dependency implementation of:
 * 1. Liquid clip-path leading-edge / trailing-edge pill indicator
 * 2. Smooth 60fps KPI number count-up (AnimatedNumber)
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Liquid clip-path pill indicator:
 * Leading edge reaches destination in ~210ms (easeOutCubic),
 * trailing edge glides behind in ~390ms (easeInOutCubic).
 */
export function useLiquidIndicator(activeKey, extraDeps = [], options = {}) {
  const radius = options.radius ?? 8
  const containerRef = useRef(null)
  const indicatorRef = useRef(null)
  const itemRefs = useRef(new Map())
  const curRectRef = useRef(null)
  const rafRef = useRef(null)

  const registerItem = (key) => (node) => {
    if (node) itemRefs.current.set(key, node)
    else itemRefs.current.delete(key)
  }

  const paintClip = (rect) => {
    const el = indicatorRef.current
    const container = containerRef.current
    if (!el || !container || !rect) return

    const cw = container.clientWidth
    const ch = container.clientHeight
    const top = Math.max(0, rect.top)
    const left = Math.max(0, rect.left)
    const rightInset = Math.max(0, cw - rect.right)
    const bottomInset = Math.max(0, ch - rect.bottom)

    el.style.clipPath = `inset(${top}px ${rightInset}px ${bottomInset}px ${left}px round ${radius}px)`
    el.style.webkitClipPath = `inset(${top}px ${rightInset}px ${bottomInset}px ${left}px round ${radius}px)`
    el.style.opacity = '1'
  }

  const measureActive = () => {
    const target = itemRefs.current.get(activeKey)
    if (!target) return null
    const top = target.offsetTop
    const left = target.offsetLeft
    return {
      top,
      left,
      bottom: top + target.offsetHeight,
      right: left + target.offsetWidth,
    }
  }

  useLayoutEffect(() => {
    const next = measureActive()
    if (!next) return

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    const prev = curRectRef.current
    if (!prev || prefersReducedMotion()) {
      curRectRef.current = { ...next }
      paintClip(next)
      return
    }

    const start = { ...prev }
    const dy = next.top - start.top
    const dx = next.left - start.left
    const isVertical = Math.abs(dy) >= Math.abs(dx)

    const LEAD_MS = 210
    const TRAIL_MS = 390
    const CROSS_MS = 300
    const t0 = performance.now()

    const step = (now) => {
      const elapsed = now - t0
      const leadP = easeOutCubic(Math.min(1, elapsed / LEAD_MS))
      const trailP = easeInOutCubic(Math.min(1, elapsed / TRAIL_MS))
      const crossP = easeInOutCubic(Math.min(1, elapsed / CROSS_MS))

      let top, bottom, left, right

      if (isVertical) {
        if (dy >= 0) {
          bottom = start.bottom + (next.bottom - start.bottom) * leadP
          top = start.top + (next.top - start.top) * trailP
        } else {
          top = start.top + (next.top - start.top) * leadP
          bottom = start.bottom + (next.bottom - start.bottom) * trailP
        }
        left = start.left + (next.left - start.left) * crossP
        right = start.right + (next.right - start.right) * crossP
      } else {
        if (dx >= 0) {
          right = start.right + (next.right - start.right) * leadP
          left = start.left + (next.left - start.left) * trailP
        } else {
          left = start.left + (next.left - start.left) * leadP
          right = start.right + (next.right - start.right) * trailP
        }
        top = start.top + (next.top - start.top) * crossP
        bottom = start.bottom + (next.bottom - start.bottom) * crossP
      }

      const frameRect = { top, bottom, left, right }
      curRectRef.current = frameRect
      paintClip(frameRect)

      if (elapsed < TRAIL_MS) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        curRectRef.current = { ...next }
        paintClip(next)
        rafRef.current = null
      }
    }

    rafRef.current = requestAnimationFrame(step)

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...extraDeps])

  useEffect(() => {
    const snap = () => {
      const next = measureActive()
      if (!next) return
      curRectRef.current = { ...next }
      paintClip(next)
    }
    window.addEventListener('resize', snap)
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(snap)
      ro.observe(containerRef.current)
    }
    return () => {
      window.removeEventListener('resize', snap)
      ro?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...extraDeps])

  return { containerRef, indicatorRef, registerItem }
}

// Compatibility alias in case any component imports the previous hook name
export const useElasticIndicator = useLiquidIndicator

/**
 * Smooth 60fps numeric count-up animation for KPI figures.
 */
export function AnimatedNumber({ value = 0, format = (v) => String(Math.round(v)), duration = 620 }) {
  const target = Number(value) || 0
  const [display, setDisplay] = useState(prefersReducedMotion() ? target : 0)
  const fromRef = useRef(0)

  useEffect(() => {
    if (prefersReducedMotion()) {
      fromRef.current = target
      setDisplay(target)
      return
    }

    const startVal = fromRef.current
    const delta = target - startVal
    if (Math.abs(delta) < 0.0001) {
      setDisplay(target)
      return
    }

    let rafId = null
    const t0 = performance.now()

    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const current = startVal + delta * easeOutCubic(p)
      fromRef.current = current
      setDisplay(current)
      if (p < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
        setDisplay(target)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [target, duration])

  return <>{format(display)}</>
}