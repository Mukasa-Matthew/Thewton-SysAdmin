import type { Edge, Node } from '@xyflow/react'

function hashId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return Math.abs(h)
}

interface SimNode {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  degree: number
}

export interface ForceLayoutOptions {
  /** Approximate card size used for collision (React Flow positions are top-left). */
  nodeWidth?: number
  nodeHeight?: number
  /** Minimum gap between node boxes (not centers). */
  minGap?: number
  iterations?: number
  repulsion?: number
  springLength?: number
  springStrength?: number
  /** Pull toward centroid; keep low so clusters don't collapse into a ball. */
  gravity?: number
  damping?: number
}

/**
 * Obsidian-like force layout with hard collision so cards don't stack.
 * Layout canvas grows with graph size — nodes are not clamped into a small box.
 */
export function forceLayoutNodes(
  nodes: Node[],
  edges: Edge[],
  options?: ForceLayoutOptions,
): Node[] {
  if (nodes.length === 0) return nodes

  const n = nodes.length
  const nodeWidth = options?.nodeWidth ?? 180
  const nodeHeight = options?.nodeHeight ?? 64
  const minGap = options?.minGap ?? 56
  // Center-to-center clearance so rectangles + gap never overlap.
  const minDist = Math.hypot(nodeWidth + minGap, nodeHeight + minGap) * 0.72
  const iterations = options?.iterations ?? 360
  const repulsion = options?.repulsion ?? 90_000
  const baseSpring = options?.springLength ?? Math.max(340, minDist * 1.35)
  const springStrength = options?.springStrength ?? 0.028
  const gravity = options?.gravity ?? 0.004
  const damping = options?.damping ?? 0.86

  // Seed on a wide ring sized for this graph — start already spaced.
  const ringRadius = Math.max(280, (n * minDist) / (Math.PI * 1.4))
  const sims: SimNode[] = nodes.map((node, i) => {
    const angle = (i / n) * Math.PI * 2 + (hashId(node.id) % 100) / 1000
    const radius = ringRadius * (0.75 + (hashId(node.id) % 5) * 0.08)
    const jitter = ((hashId(node.id) % 1000) / 1000 - 0.5) * minDist * 0.35
    return {
      id: node.id,
      x: Math.cos(angle) * radius + jitter,
      y: Math.sin(angle) * radius - jitter * 0.5,
      vx: 0,
      vy: 0,
      degree: 0,
    }
  })

  const byId = new Map(sims.map((s) => [s.id, s]))
  const links = edges
    .map((e) => ({
      source: byId.get(e.source),
      target: byId.get(e.target),
    }))
    .filter((l): l is { source: SimNode; target: SimNode } => Boolean(l.source && l.target))

  for (const link of links) {
    link.source.degree += 1
    link.target.degree += 1
  }

  for (let iter = 0; iter < iterations; iter++) {
    const cool = 1 - iter / iterations

    // Charge: strong short-range, softer long-range (Obsidian-like spread).
    for (let i = 0; i < sims.length; i++) {
      for (let j = i + 1; j < sims.length; j++) {
        const a = sims[i]!
        const b = sims[j]!
        let dx = a.x - b.x
        let dy = a.y - b.y
        let distSq = dx * dx + dy * dy
        if (distSq < 1) {
          dx = ((hashId(a.id) % 7) - 3) || 1
          dy = ((hashId(b.id) % 5) - 2) || 1
          distSq = dx * dx + dy * dy
        }
        const dist = Math.sqrt(distSq)
        // Extra push when inside collision radius.
        const overlapBoost = dist < minDist ? 4.5 : 1
        const force = (repulsion * overlapBoost) / distSq
        const fx = (dx / dist) * force * cool
        const fy = (dy / dist) * force * cool
        a.vx += fx
        a.vy += fy
        b.vx -= fx
        b.vy -= fy
      }
    }

    // Springs: hubs get longer ideal edge length so neighbors fan out.
    for (const link of links) {
      const a = link.source
      const b = link.target
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy))
      const hubFactor = 1 + Math.min(a.degree, b.degree) * 0.08
      const ideal = Math.max(baseSpring * hubFactor, minDist * 1.15)
      const stretch = dist - ideal
      const force = stretch * springStrength
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      a.vx += fx
      a.vy += fy
      b.vx -= fx
      b.vy -= fy
    }

    // Weak gravity toward component centroid (not a fixed origin).
    let gx = 0
    let gy = 0
    for (const s of sims) {
      gx += s.x
      gy += s.y
    }
    gx /= n
    gy /= n

    for (const s of sims) {
      s.vx += (gx - s.x) * gravity
      s.vy += (gy - s.y) * gravity
      s.vx *= damping
      s.vy *= damping
      // Cap step so late iterations settle without teleporting.
      const maxStep = 28 * cool + 2
      const speed = Math.hypot(s.vx, s.vy)
      if (speed > maxStep) {
        s.vx = (s.vx / speed) * maxStep
        s.vy = (s.vy / speed) * maxStep
      }
      s.x += s.vx
      s.y += s.vy
    }

    // Hard collision resolve — guarantees cards don't sit on top of each other.
    if (iter % 2 === 0 || iter > iterations - 40) {
      separateCollisions(sims, minDist)
    }
  }

  // Final collision pass until stable (or capped).
  for (let k = 0; k < 40; k++) {
    if (!separateCollisions(sims, minDist)) break
  }

  const minX = Math.min(...sims.map((s) => s.x))
  const minY = Math.min(...sims.map((s) => s.y))
  const pad = 100

  return nodes.map((node) => {
    const sim = byId.get(node.id)!
    return {
      ...node,
      position: {
        // Position is top-left of the card in React Flow.
        x: sim.x - minX + pad - nodeWidth / 2,
        y: sim.y - minY + pad - nodeHeight / 2,
      },
    }
  })
}

/** Push overlapping centers apart. Returns true if any pair was moved. */
function separateCollisions(sims: SimNode[], minDist: number): boolean {
  let moved = false
  for (let i = 0; i < sims.length; i++) {
    for (let j = i + 1; j < sims.length; j++) {
      const a = sims[i]!
      const b = sims[j]!
      let dx = b.x - a.x
      let dy = b.y - a.y
      let dist = Math.hypot(dx, dy)
      if (dist < 0.01) {
        dx = 1
        dy = 0
        dist = 1
      }
      if (dist < minDist) {
        const push = (minDist - dist) / 2
        const ux = dx / dist
        const uy = dy / dist
        a.x -= ux * push
        a.y -= uy * push
        b.x += ux * push
        b.y += uy * push
        moved = true
      }
    }
  }
  return moved
}

/** Returns the set of node ids within 1 hop of `focusId` (including itself). */
export function localNeighborhood(
  focusId: string,
  edges: Edge[],
): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set<string>([focusId])
  const edgeIds = new Set<string>()
  for (const edge of edges) {
    if (edge.source === focusId || edge.target === focusId) {
      nodes.add(edge.source)
      nodes.add(edge.target)
      edgeIds.add(edge.id)
    }
  }
  return { nodes, edges: edgeIds }
}
