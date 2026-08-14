import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { NoteDetail } from '@/components/NoteDetail'
import { listSessions } from '@/db/sessions'
import { getTopicStrengths, type TopicStrength } from '@/db/reviews'
import { buildGraph, nodeRadius, stepSimulation, type Graph } from '@/lib/graph'
import { getDomain } from '@/data/domains'
import type { Session } from '@/db/schema'

/** Physics never fully stops, so the web always breathes a little. */
const IDLE_ALPHA = 0.04

export function ConstellationScreen() {
  const sessions = useLiveQuery(() => listSessions(), [], [] as Session[])
  const strengths = useLiveQuery(() => getTopicStrengths(), [], new Map<string, TopicStrength>())

  const [selected, setSelected] = useState<number | null>(null)
  const [reading, setReading] = useState<Session | null>(null)

  const graph = useMemo<Graph>(() => buildGraph(sessions, strengths), [sessions, strengths])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const view = useRef({ scale: 1, tx: 0, ty: 0 })
  const alpha = useRef(1)
  const fitted = useRef(false)
  const userMoved = useRef(false)
  const dragNode = useRef<number | null>(null)
  const selectedRef = useRef<number | null>(null)
  selectedRef.current = selected

  useEffect(() => {
    alpha.current = 1
    view.current = { scale: 1, tx: 0, ty: 0 }
    fitted.current = false
    userMoved.current = false
    dragNode.current = null
    setSelected(null)
  }, [graph])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      for (let i = 0; i < 320; i += 1) stepSimulation(graph, 1 - i / 320)
      alpha.current = 0
    }

    const styles = getComputedStyle(document.documentElement)
    const palette = {
      edge: styles.getPropertyValue('--color-ink-faint').trim() || '#66647a',
      label: styles.getPropertyValue('--color-ink-dim').trim() || '#9b98ad',
      canvas: styles.getPropertyValue('--color-canvas').trim() || '#000000',
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const rect = canvas!.getBoundingClientRect()
      canvas!.width = Math.round(rect.width * dpr)
      canvas!.height = Math.round(rect.height * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    function fitToView(rect: DOMRect) {
      if (graph.nodes.length === 0) return
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (const node of graph.nodes) {
        minX = Math.min(minX, node.x)
        maxX = Math.max(maxX, node.x)
        minY = Math.min(minY, node.y)
        maxY = Math.max(maxY, node.y)
      }

      const padX = 56
      const padTop = 104
      const padBottom = 120
      const availableW = Math.max(80, rect.width - padX * 2)
      const availableH = Math.max(80, rect.height - padTop - padBottom)
      const spanX = Math.max(1, maxX - minX)
      const spanY = Math.max(1, maxY - minY)
      const scale = Math.min(1.5, Math.min(availableW / spanX, availableH / spanY))

      view.current = {
        scale,
        tx: -((minX + maxX) / 2) * scale,
        ty: -((minY + maxY) / 2) * scale + (padTop - padBottom) / 2,
      }
    }

    let frame = 0

    function draw(time: number) {
      const rect = canvas!.getBoundingClientRect()

      if (alpha.current > IDLE_ALPHA) {
        stepSimulation(graph, alpha.current, dragNode.current)
        alpha.current *= 0.985
      } else {
        if (!fitted.current) {
          fitted.current = true
          if (!userMoved.current) fitToView(rect)
        }
        // Keep a whisper of physics so dragged nodes settle and the layout
        // stays alive, the way Obsidian's graph does.
        stepSimulation(graph, IDLE_ALPHA, dragNode.current)
      }

      const { scale, tx, ty } = view.current
      const cx = rect.width / 2 + tx
      const cy = rect.height / 2 + ty
      const active = selectedRef.current
      const near = active === null ? null : graph.neighbours.get(active)

      ctx!.clearRect(0, 0, rect.width, rect.height)

      for (const edge of graph.edges) {
        const a = graph.nodes[edge.a]!
        const b = graph.nodes[edge.b]!
        const touches = active !== null && (edge.a === active || edge.b === active)

        if (active !== null && !touches) {
          ctx!.globalAlpha = 0.06
          ctx!.strokeStyle = palette.edge
          ctx!.lineWidth = 0.8
        } else if (touches) {
          ctx!.globalAlpha = 0.9
          ctx!.strokeStyle = getDomain(graph.nodes[active]!.domain).color
          ctx!.lineWidth = 1.6
        } else {
          ctx!.globalAlpha = 0.22 + edge.weight * 0.3
          ctx!.strokeStyle = palette.edge
          ctx!.lineWidth = 0.9 + edge.weight * 0.5
        }

        ctx!.beginPath()
        ctx!.moveTo(cx + a.x * scale, cy + a.y * scale)
        ctx!.lineTo(cx + b.x * scale, cy + b.y * scale)
        ctx!.stroke()
      }
      ctx!.globalAlpha = 1

      const pulse = 0.5 + 0.5 * Math.sin(time / 620)
      const alwaysLabel = graph.nodes.length <= 14

      graph.nodes.forEach((node, index) => {
        const x = cx + node.x * scale
        const y = cy + node.y * scale
        const radius = nodeRadius(node, graph.degree[index] ?? 0) * scale
        const color = getDomain(node.domain).color
        const isSelected = active === index
        const isNeighbour = near?.has(index) ?? false
        // Selecting a node dims everything it is not connected to — the single
        // interaction that makes a dense graph legible.
        const dimmed = active !== null && !isSelected && !isNeighbour

        const glow = 0.4 + node.strength * 0.6
        ctx!.shadowBlur = (isSelected ? 28 : 14) * (0.4 + glow)
        ctx!.shadowColor = color
        ctx!.globalAlpha = dimmed ? 0.14 : node.due ? 0.5 + pulse * 0.5 : glow
        ctx!.fillStyle = color
        ctx!.beginPath()
        ctx!.arc(x, y, radius, 0, Math.PI * 2)
        ctx!.fill()
        ctx!.shadowBlur = 0

        if (isSelected) {
          ctx!.globalAlpha = 1
          ctx!.strokeStyle = palette.canvas
          ctx!.lineWidth = 2.5
          ctx!.beginPath()
          ctx!.arc(x, y, radius + 5, 0, Math.PI * 2)
          ctx!.stroke()
          ctx!.strokeStyle = color
          ctx!.lineWidth = 1.5
          ctx!.stroke()
        }

        if (alwaysLabel || scale > 1.25 || isSelected || isNeighbour) {
          ctx!.globalAlpha = dimmed ? 0.12 : isSelected ? 1 : 0.72
          ctx!.fillStyle = palette.label
          ctx!.font = `${isSelected ? 700 : 600} 11px -apple-system, system-ui, sans-serif`
          ctx!.textAlign = 'center'
          ctx!.fillText(node.title, x, y + radius + 14)
        }
      })
      ctx!.globalAlpha = 1

      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [graph])

  // --- gestures -------------------------------------------------------
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ moved: false, lastDistance: 0 })

  function toWorld(clientX: number, clientY: number) {
    const rect = canvasRef.current!.getBoundingClientRect()
    const { scale, tx, ty } = view.current
    return {
      x: (clientX - rect.left - rect.width / 2 - tx) / scale,
      y: (clientY - rect.top - rect.height / 2 - ty) / scale,
    }
  }

  function hitTest(clientX: number, clientY: number): number | null {
    const world = toWorld(clientX, clientY)
    let hit: number | null = null
    let best = Infinity
    graph.nodes.forEach((node, index) => {
      const distance = Math.hypot(node.x - world.x, node.y - world.y)
      const reach = Math.max(nodeRadius(node, graph.degree[index] ?? 0) + 14, 22)
      if (distance < reach && distance < best) {
        best = distance
        hit = index
      }
    })
    return hit
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    try {
      ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
    } catch {
      /* capture is an optimisation, not a requirement */
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    gesture.current.moved = false
    gesture.current.lastDistance = 0

    if (pointers.current.size === 1) {
      dragNode.current = hitTest(event.clientX, event.clientY)
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const next = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, next)

    const points = [...pointers.current.values()]

    if (points.length >= 2) {
      const [p1, p2] = points as [{ x: number; y: number }, { x: number; y: number }]
      const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y)
      if (gesture.current.lastDistance > 0) {
        const ratio = distance / gesture.current.lastDistance
        view.current.scale = Math.min(4, Math.max(0.35, view.current.scale * ratio))
      }
      gesture.current.lastDistance = distance
      gesture.current.moved = true
      userMoved.current = true
      dragNode.current = null
      return
    }

    const dx = next.x - previous.x
    const dy = next.y - previous.y
    if (Math.abs(dx) + Math.abs(dy) > 2) gesture.current.moved = true

    const held = dragNode.current
    if (held !== null) {
      // Dragging a star, not the canvas.
      const world = toWorld(next.x, next.y)
      const node = graph.nodes[held]!
      node.x = world.x
      node.y = world.y
      node.vx = 0
      node.vy = 0
      alpha.current = Math.max(alpha.current, 0.28)
      return
    }

    if (gesture.current.moved) userMoved.current = true
    view.current.tx += dx
    view.current.ty += dy
  }

  function onPointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(event.pointerId)
    gesture.current.lastDistance = 0
    const wasDragging = dragNode.current !== null
    dragNode.current = null

    if (pointers.current.size > 0) return
    if (gesture.current.moved) {
      // Releasing a dragged node lets the layout relax around its new home.
      if (wasDragging) alpha.current = Math.max(alpha.current, 0.2)
      return
    }
    setSelected(hitTest(event.clientX, event.clientY))
  }

  const selectedNode = selected === null ? null : graph.nodes[selected]
  const selectedSession = selectedNode
    ? sessions.find((s) => s.id === selectedNode.sessionId)
    : undefined

  if (sessions.length === 0) {
    return (
      <div className="relative z-10 flex h-full flex-col">
        <header className="pt-safe shrink-0 px-6">
          <div className="pb-2">
            <h1 className="font-display text-[28px] leading-tight tracking-tight">Your web</h1>
            <p className="mt-1 text-[13px] text-ink-faint">
              Every topic you finish becomes a star.
            </p>
          </div>
        </header>
        <div className="grid flex-1 place-items-center px-6 pb-tabbar">
          <div className="max-w-[260px] text-center">
            <div className="mx-auto mb-6 size-3 rounded-full bg-glow-soft shadow-[0_0_24px_6px_color-mix(in_oklab,var(--color-glow)_45%,transparent)]" />
            <p className="text-[14px] leading-relaxed text-ink-faint">
              Nothing here yet. Finish your first topic and it will appear — then watch what happens
              when two of them turn out to be related.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="relative z-10 h-full">
        <header className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-10 px-6">
          <div>
            <h1 className="font-display text-[24px] leading-none tracking-tight">Your web</h1>
            <p className="numeric mt-1 text-[12px] text-ink-faint">
              {graph.nodes.length} {graph.nodes.length === 1 ? 'star' : 'stars'} ·{' '}
              {graph.edges.length} {graph.edges.length === 1 ? 'connection' : 'connections'}
            </p>
          </div>
        </header>

        <canvas
          ref={canvasRef}
          className="h-full w-full touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />

        <AnimatePresence>
          {selectedNode && selectedSession && (
            <motion.div
              className="absolute inset-x-4 z-20"
              style={{ bottom: 'calc(var(--tabbar-total) + 16px)' }}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="rounded-2xl border border-hairline bg-surface p-4">
                <div className="flex items-center gap-2">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: `var(--ink-${selectedNode.domain})` }}
                  />
                  <span className="text-[10.5px] font-semibold tracking-[0.14em] text-ink-faint uppercase">
                    {getDomain(selectedNode.domain).label}
                  </span>
                  <span className="numeric ml-auto text-[11px] text-ink-faint">
                    {graph.degree[selected!] ?? 0} links
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-[19px] leading-tight">
                  {selectedNode.title}
                </h2>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReading(selectedSession)}
                    className="tap-target flex-1 rounded-xl bg-raised text-[14px] font-medium"
                  >
                    Read my note
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="tap-target rounded-xl border border-hairline px-4 text-[14px] text-ink-dim"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Not wrapped in AnimatePresence — a full-screen sheet must be able to
          close without waiting on an animation frame. See App.tsx. */}
      {reading && <NoteDetail session={reading} onClose={() => setReading(null)} />}
    </>
  )
}
