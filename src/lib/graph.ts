import type { DomainId } from '@/data/domains'
import { getTopic } from '@/data/topics'
import type { TopicStrength } from '@/db/reviews'
import type { Session } from '@/db/schema'

export interface GraphNode {
  sessionId: string
  topicId: string
  title: string
  domain: DomainId
  /** 0 = just written, 1 = consolidated. Drives radius and brightness. */
  strength: number
  due: boolean
  x: number
  y: number
  vx: number
  vy: number
}

export interface GraphEdge {
  a: number
  b: number
  /** 0..1. Shared tags make a strong link; a shared domain makes a weak one. */
  weight: number
  shared: string[]
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /** node index -> indices of everything it links to. */
  neighbours: Map<number, Set<number>>
  /** node index -> link count, which drives radius the way Obsidian does it. */
  degree: number[]
}

/**
 * Nodes and edges are derived at read time, never stored — so the web can
 * never drift out of sync with the notes behind it.
 */
export function buildGraph(
  sessions: Session[],
  strengths: Map<string, TopicStrength>,
): Graph {
  const nodes: GraphNode[] = []

  sessions.forEach((session, index) => {
    const topic = getTopic(session.topicId)
    if (!topic) return
    const strength = strengths.get(session.topicId)
    // Seed on a spiral so the simulation starts from something already
    // spread out — a random cloud takes far longer to settle.
    const angle = index * 2.399
    const radius = 26 * Math.sqrt(index + 1)
    nodes.push({
      sessionId: session.id,
      topicId: session.topicId,
      title: topic.title,
      domain: topic.domain,
      strength: strength?.strength ?? 0,
      due: strength?.due ?? false,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      vx: 0,
      vy: 0,
    })
  })

  const edges: GraphEdge[] = []
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = getTopic(nodes[i]!.topicId)
      const b = getTopic(nodes[j]!.topicId)
      if (!a || !b) continue

      const shared = a.tags.filter((tag) => b.tags.includes(tag))
      if (shared.length > 0) {
        edges.push({ a: i, b: j, weight: Math.min(1, 0.45 + shared.length * 0.25), shared })
      } else if (a.domain === b.domain) {
        edges.push({ a: i, b: j, weight: 0.28, shared: [] })
      }
    }
  }

  const neighbours = new Map<number, Set<number>>()
  const degree = new Array<number>(nodes.length).fill(0)
  for (const edge of edges) {
    if (!neighbours.has(edge.a)) neighbours.set(edge.a, new Set())
    if (!neighbours.has(edge.b)) neighbours.set(edge.b, new Set())
    neighbours.get(edge.a)!.add(edge.b)
    neighbours.get(edge.b)!.add(edge.a)
    degree[edge.a] = (degree[edge.a] ?? 0) + 1
    degree[edge.b] = (degree[edge.b] ?? 0) + 1
  }

  return { nodes, edges, neighbours, degree }
}

const CENTER_PULL = 0.0016
const REPULSION = 2600
const DAMPING = 0.86

/**
 * One tick of the force simulation. `alpha` cools from 1 to 0.
 * `pinned` is the node currently under the user's finger, which is moved by
 * the drag rather than by forces.
 */
export function stepSimulation(graph: Graph, alpha: number, pinned: number | null = null): void {
  const { nodes, edges } = graph

  for (const node of nodes) {
    node.vx -= node.x * CENTER_PULL
    node.vy -= node.y * CENTER_PULL
  }

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i]!
      const b = nodes[j]!
      let dx = b.x - a.x
      let dy = b.y - a.y
      let d2 = dx * dx + dy * dy
      if (d2 < 1) {
        // Perfectly coincident nodes produce NaN; nudge them apart instead.
        dx = (Math.random() - 0.5) * 2
        dy = (Math.random() - 0.5) * 2
        d2 = 1
      }
      const force = Math.min(REPULSION / d2, 40)
      const d = Math.sqrt(d2)
      const fx = (dx / d) * force
      const fy = (dy / d) * force
      a.vx -= fx
      a.vy -= fy
      b.vx += fx
      b.vy += fy
    }
  }

  for (const edge of edges) {
    const a = nodes[edge.a]!
    const b = nodes[edge.b]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const d = Math.sqrt(dx * dx + dy * dy) || 1
    const target = edge.weight > 0.4 ? 78 : 130
    const force = (d - target) * 0.02 * edge.weight
    const fx = (dx / d) * force
    const fy = (dy / d) * force
    a.vx += fx
    a.vy += fy
    b.vx -= fx
    b.vy -= fy
  }

  nodes.forEach((node, index) => {
    if (index === pinned) {
      // A dragged node is placed by the finger, but keeps pushing its
      // neighbours around — that responsiveness is what makes the graph feel
      // physical rather than like a picture.
      node.vx = 0
      node.vy = 0
      return
    }
    node.vx *= DAMPING
    node.vy *= DAMPING
    node.x += node.vx * alpha
    node.y += node.vy * alpha
  })
}

/**
 * Radius in world units, before the view transform. Recall strength sets the
 * floor; link count adds to it, so well-connected topics read as hubs.
 */
export function nodeRadius(node: GraphNode, degree = 0): number {
  return 4.5 + node.strength * 4 + Math.min(4.5, Math.sqrt(degree) * 1.9)
}
