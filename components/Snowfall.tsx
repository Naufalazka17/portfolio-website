'use client'

import { useEffect, useRef } from 'react'

/**
 * Lightweight canvas-based snowfall effect themed for "Snow Night".
 * Renders soft, drifting snowflakes across the viewport without blocking
 * pointer events or affecting layout. Auto-pauses when the tab is hidden
 * and respects prefers-reduced-motion. Adapts particle color to current theme.
 */
interface Snowflake {
  x: number
  y: number
  r: number
  speed: number
  sway: number
  swayOffset: number
  opacity: number
}

export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Respect reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    let animationId: number
    let flakes: Snowflake[] = []
    let width = 0
    let height = 0

    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const createFlakes = () => {
      // Density scaled for smooth performance across mobile and desktop
      const count = Math.max(20, Math.min(100, Math.floor((width * height) / 18000)))
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 2.2 + 0.6,
        speed: Math.random() * 0.7 + 0.25,
        sway: Math.random() * 1.1 + 0.3,
        swayOffset: Math.random() * Math.PI * 2,
        opacity: Math.random() * 0.5 + 0.3,
      }))
    }

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      const isDark = document.documentElement.classList.contains('dark')

      for (const flake of flakes) {
        flake.y += flake.speed
        flake.x += Math.sin(flake.y * 0.01 + flake.swayOffset) * flake.sway

        if (flake.y > height) {
          flake.y = -5
          flake.x = Math.random() * width
        }
        if (flake.x > width) flake.x = 0
        if (flake.x < 0) flake.x = width

        ctx.beginPath()
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
        ctx.fillStyle = isDark
          ? `rgba(255, 255, 255, ${flake.opacity})`
          : `rgba(100, 116, 139, ${flake.opacity * 0.4})`
        ctx.fill()
      }

      animationId = requestAnimationFrame(draw)
    }

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(animationId)
      } else {
        animationId = requestAnimationFrame(draw)
      }
    }

    const onResize = () => {
      resize()
      createFlakes()
    }

    resize()
    createFlakes()
    animationId = requestAnimationFrame(draw)

    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[1]"
      style={{ opacity: 0.7 }}
    />
  )
}
