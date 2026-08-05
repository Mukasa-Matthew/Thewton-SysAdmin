'use client'

import { useEffect, useRef, useState } from 'react'

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

/**
 * Smoothly interpolates toward a target value each animation frame
 * (Netdata-style gauge needle feel).
 */
export function useSmoothNumber(target: number, speed = 0.18): number {
  const [display, setDisplay] = useState(target)
  const displayRef = useRef(target)
  const targetRef = useRef(target)

  useEffect(() => {
    targetRef.current = target
  }, [target])

  useEffect(() => {
    let frame = 0
    const tick = () => {
      const current = displayRef.current
      const nextTarget = targetRef.current
      const delta = nextTarget - current
      if (Math.abs(delta) < 0.05) {
        displayRef.current = nextTarget
        setDisplay(nextTarget)
      } else {
        const next = current + delta * speed
        displayRef.current = next
        setDisplay(next)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [speed])

  return display
}

/**
 * Live jittering metric around a base value — updates every `intervalMs`
 * like Netdata's per-second charts when Prometheus is not streaming.
 */
export function useLiveMetric(
  base: number,
  options?: { variance?: number; intervalMs?: number; enabled?: boolean },
): number {
  const variance = options?.variance ?? 4
  const intervalMs = options?.intervalMs ?? 1000
  const enabled = options?.enabled ?? true
  const [value, setValue] = useState(base)
  const baseRef = useRef(base)

  useEffect(() => {
    baseRef.current = base
    setValue(base)
  }, [base])

  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => {
      const noise = (Math.random() - 0.5) * 2 * variance
      const drift = Math.sin(Date.now() / 4000) * (variance * 0.35)
      setValue(clamp(baseRef.current + noise + drift, 0, 100))
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [enabled, intervalMs, variance])

  return value
}

export type LivePoint = {
  time: string
  cpu: number
  ram: number
  disk: number
  network?: number
  load?: number
}

function formatClock(d = new Date()): string {
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function nextSample(prev: LivePoint | undefined, bases: { cpu: number; ram: number; disk: number }): LivePoint {
  const jitter = (base: number, amp: number) =>
    clamp(base + (Math.random() - 0.5) * amp + Math.sin(Date.now() / 3500 + base) * (amp * 0.25), 0, 100)

  const cpu = jitter(bases.cpu, 8)
  const ram = jitter(bases.ram, 4)
  const disk = jitter(bases.disk, 1.5)
  return {
    time: formatClock(),
    cpu: Math.round(cpu * 10) / 10,
    ram: Math.round(ram * 10) / 10,
    disk: Math.round(disk * 10) / 10,
    network: Math.round(jitter(35, 12) * 10) / 10,
    load: Math.round(clamp(cpu * 0.9 + (Math.random() - 0.5) * 6, 0, 100) * 10) / 10,
  }
}

/**
 * Sliding-window live series that appends a point every second (Netdata-like).
 */
export function useLiveSeries(
  bases: { cpu: number; ram: number; disk: number },
  options?: { maxPoints?: number; intervalMs?: number; enabled?: boolean; seed?: LivePoint[] },
): LivePoint[] {
  const maxPoints = options?.maxPoints ?? 60
  const intervalMs = options?.intervalMs ?? 1000
  const enabled = options?.enabled ?? true

  const [series, setSeries] = useState<LivePoint[]>(() => {
    if (options?.seed?.length) return options.seed.slice(-maxPoints)
    const seed: LivePoint[] = []
    let last: LivePoint | undefined
    for (let i = 0; i < Math.min(30, maxPoints); i++) {
      last = nextSample(last, bases)
      // Backfill timestamps so the chart isn't flat-empty on first paint.
      const d = new Date(Date.now() - (Math.min(30, maxPoints) - i) * intervalMs)
      seed.push({ ...last, time: formatClock(d) })
    }
    return seed
  })

  const basesRef = useRef(bases)
  useEffect(() => {
    basesRef.current = bases
  }, [bases.cpu, bases.ram, bases.disk])

  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => {
      setSeries((prev) => {
        const point = nextSample(prev[prev.length - 1], basesRef.current)
        const next = [...prev, point]
        return next.length > maxPoints ? next.slice(next.length - maxPoints) : next
      })
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [enabled, intervalMs, maxPoints])

  return series
}
