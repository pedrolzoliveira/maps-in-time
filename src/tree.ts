import { create } from './dom.ts'
import { type Lineage, type Relative } from './lineage.ts'
import { formatShare } from './lineageview.ts'
import type { Entry } from './search.ts'
import { formatRange, formatYear, LAST_YEAR } from './timeline.ts'

const SHORT = 5
/** How many smaller branches a click adds. A large empire can have dozens. */
const MORE = 10
const SMALL_SHARE = 0.1
const COLUMN = 296
const ROW = 92
const NODE = { width: 240, height: 78 }
const MARGIN = 24
/** Room for "Before" and "After" above the first column on each side. */
const HEADING = 32

export type Side = 'before' | 'after'

/** A state in the tree. Without an entry it is not on the map. */
export interface TreeState {
  name: string
  from?: number
  to?: number
  entry?: Entry
}

/** A state that is linked to the one it branches from. */
export interface Branch<S extends TreeState> {
  state: S
  text: string
  /** How thick its line is, from 0 to 1. */
  weight: number
  /** When the two were linked, if known. */
  year?: number
}

/** What a tree shows: where its links come from, and the words for them. */
export interface TreeKind<S extends TreeState> {
  branches(state: S, side: Side): Branch<S>[]
  none: Record<Side, string>
  /** Shown instead of `none` after a state that is still on the map. */
  current: string
  /** What a click on a state shows. */
  hint: Record<Side, string>
  /** The words on the button that opens more branches, and on the one that closes them. */
  more(count: number): string
  less: string
}

interface Node {
  state: TreeState
  /** Missing for the state in the middle. */
  link?: Branch<TreeState>
  children?: Node[]
  /** Branches that are not shown yet. */
  hidden: Node[]
}

interface Placed {
  node: Node
  depth: number
  y: number
  parent?: Placed
}

function yearsOf(from?: number, to?: number): string {
  if (from !== undefined && to !== undefined) return formatRange(from, to)
  if (from !== undefined) return `From ${formatYear(from)}`
  return to !== undefined ? `Until ${formatYear(to)}` : 'Not on this map'
}

/** What happened to the land between a state and the one it branches from. */
export function describeLink({ share, ownShare, year }: Relative, side: Side): string {
  const when = formatYear(year)
  // A small state's part of a large empire says little, so its box is about its own land.
  if (share < SMALL_SHARE && ownShare > share) {
    const own = `${formatShare(ownShare)} of its own land`
    return side === 'before' ? `Lost ${own} here after ${when}` : `Got ${own} from here in ${when}`
  }
  const land = `${formatShare(share)} of this land`
  return side === 'before' ? `Held ${land} until ${when}` : `Took over ${land} in ${when}`
}

/** Who held a state's land before and after it. */
export const landTree = (lineageOf: (entry: Entry) => Lineage): TreeKind<Entry & TreeState> => ({
  branches: (entry, side) =>
    lineageOf(entry).linked[side].map((relative) => ({
      state: { ...relative.entry, entry: relative.entry },
      text: describeLink(relative, side),
      weight: relative.share,
      year: relative.year,
    })),
  none: { before: 'No state recorded just before', after: 'No state recorded just after' },
  current: 'It still holds this land',
  hint: { before: 'Show who held its land before', after: 'Show who held its land after' },
  more: (count) => `Show more (${count} smaller)`,
  less: 'Show only the largest',
})

/** A tree that grows as its branches are clicked: earlier states to the left, later ones to the right. */
export function createTree(
  root: HTMLElement,
  onMap: (entry: Entry, year: number) => void,
) {
  const canvas = create('div', 'canvas')
  root.replaceChildren(canvas)
  let sides: Record<Side, Node> | undefined
  let kind: TreeKind<TreeState>
  /** Where each state was last drawn. */
  const spots = new Map<Node, { x: number; y: number; button: HTMLElement }>()

  function grow(node: Node, side: Side) {
    const children = kind.branches(node.state, side).map((link): Node => ({ state: link.state, link, hidden: [] }))
    node.children = children.slice(0, SHORT)
    node.hidden = children.slice(SHORT)
  }

  /** Gives every end of a branch its own row, and centers each state on its branches. */
  function place(top: Node): { placed: Placed[]; more: { parent: Placed; y: number }[]; rows: number } {
    const placed: Placed[] = []
    const more: { parent: Placed; y: number }[] = []
    let rows = 0
    const visit = (node: Node, depth: number, parent?: Placed): Placed => {
      const own: Placed = { node, depth, y: 0, parent }
      placed.push(own)
      const ys = (node.children ?? []).map((child) => visit(child, depth + 1, own).y)
      if (node.hidden.length || ys.length > SHORT) {
        ys.push(rows++)
        more.push({ parent: own, y: ys.at(-1)! })
      }
      own.y = ys.length ? (ys[0] + ys.at(-1)!) / 2 : rows++
      return own
    }
    visit(top, 0)
    return { placed, more, rows }
  }

  function render() {
    if (!sides) return
    const before = place(sides.before)
    const after = place(sides.after)
    const depthOf = ({ placed, more }: typeof before) =>
      Math.max(1, ...placed.map(({ depth }) => depth), ...more.map(({ parent }) => parent.depth + 1))
    const middle = Math.max(before.placed[0].y, after.placed[0].y)
    const center = MARGIN + depthOf(before) * COLUMN
    const below = Math.max(before.rows - before.placed[0].y, after.rows - after.placed[0].y)
    const width = center + depthOf(after) * COLUMN + NODE.width + MARGIN
    const height = (middle + below) * ROW + HEADING + MARGIN * 2

    const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    lines.setAttribute('width', String(width))
    lines.setAttribute('height', String(height))
    lines.setAttribute('aria-hidden', 'true')
    const nodes: HTMLElement[] = []
    spots.clear()

    for (const side of ['before', 'after'] as const) {
      const { placed, more } = side === 'before' ? before : after
      const direction = side === 'before' ? -1 : 1
      const shift = middle - placed[0].y
      const x = (depth: number) => center + direction * depth * COLUMN
      const y = (row: number) => MARGIN + HEADING + (row + shift) * ROW
      const connect = (parent: Placed, row: number, share: number) => {
        const from = x(parent.depth) + (direction === 1 ? NODE.width : 0)
        const to = x(parent.depth + 1) + (direction === 1 ? 0 : NODE.width)
        const [y1, y2] = [y(parent.y) + NODE.height / 2, y(row) + NODE.height / 2]
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        const bend = (from + to) / 2
        path.setAttribute('d', `M${from} ${y1} C${bend} ${y1} ${bend} ${y2} ${to} ${y2}`)
        path.setAttribute('stroke-width', String(1.5 + share * 12))
        lines.append(path)
      }
      const put = (element: HTMLElement, depth: number, row: number) => {
        element.style.left = `${x(depth)}px`
        element.style.top = `${y(row)}px`
        nodes.push(element)
      }

      const first = [...placed.filter(({ depth }) => depth === 1), ...more.filter(({ parent }) => !parent.parent)]
      const top = first.length ? Math.min(...first.map(({ y }) => y)) : placed[0].y
      put(create('h3', 'side', side === 'before' ? 'Before' : 'After'), 1, top)
      if (!first.length) {
        const holds = side === 'after' && placed[0].node.state.to === LAST_YEAR
        put(create('p', 'node none', holds ? kind.current : kind.none[side]), 1, top)
      }

      for (const own of placed) {
        const { node, depth, parent } = own
        const box = draw(node, side)
        spots.set(node, { x: x(depth), y: y(own.y), button: box.querySelector('button')! })
        if (parent) connect(parent, own.y, node.link!.weight)
        else if (side === 'after') continue
        put(box, depth, own.y)
      }
      for (const { parent, y: row } of more) {
        connect(parent, row, 0)
        const button = create('button', 'node more', parent.node.hidden.length ? kind.more(parent.node.hidden.length) : kind.less)
        button.type = 'button'
        button.addEventListener('click', () => {
          const { children = [], hidden } = parent.node
          if (hidden.length) children.push(...hidden.splice(0, MORE))
          else hidden.push(...children.splice(SHORT))
          redraw(parent.node, side)
        })
        put(button, parent.depth + 1, row)
      }
    }
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    canvas.replaceChildren(lines, ...nodes)
  }

  /** Draws the tree again around one state, which stays where it was on the screen. */
  function redraw(node: Node, side: Side) {
    const old = spots.get(node)!
    render()
    const spot = spots.get(node)!
    root.scrollLeft += spot.x - old.x
    root.scrollTop += spot.y - old.y
    spot.button.focus({ preventScroll: true })
    if (!node.children?.length) return
    // Brings the new column into view.
    const left = spot.x + (side === 'after' ? COLUMN : -COLUMN) - MARGIN
    const right = left + NODE.width + MARGIN * 2
    if (left < root.scrollLeft) root.scrollLeft = left
    else if (right > root.scrollLeft + root.clientWidth) root.scrollLeft = right - root.clientWidth
  }

  function draw(node: Node, side: Side) {
    const { state, link } = node
    const { name, from, to, entry } = state
    const box = create('div', link ? 'node' : 'node center')
    const main = create('button', 'branch')
    main.type = 'button'
    main.append(create('strong', '', name), create('span', '', yearsOf(from, to)))
    if (link) {
      main.append(create('span', 'link', node.children?.length === 0 ? kind.none[side] : link.text))
      const open = Boolean(node.children)
      main.setAttribute('aria-expanded', String(open))
      main.title = open ? 'Close this branch' : kind.hint[side]
      main.addEventListener('click', () => {
        if (node.children) {
          node.children = undefined
          node.hidden = []
        } else grow(node, side)
        redraw(node, side)
      })
    } else main.disabled = true
    box.append(main)
    if (!entry) return box
    const map = create('button', 'to-map', 'Map')
    map.type = 'button'
    map.setAttribute('aria-label', `Follow ${name} on the map`)
    map.addEventListener('click', () => onMap(entry, link?.year ?? entry.from))
    box.append(map)
    return box
  }

  return {
    open<S extends TreeState>(state: S, next: TreeKind<S>) {
      // The tree only hands back states that came from this kind.
      kind = next as unknown as TreeKind<TreeState>
      sides = { before: { state, hidden: [] }, after: { state, hidden: [] } }
      grow(sides.before, 'before')
      grow(sides.after, 'after')
      root.hidden = false
      render()
      const { x, y } = spots.get(sides.before)!
      root.scrollLeft = x + (NODE.width - root.clientWidth) / 2
      root.scrollTop = y + (NODE.height - root.clientHeight) / 2
    },
    close() {
      sides = undefined
      root.hidden = true
      spots.clear()
      canvas.replaceChildren()
    },
  }
}
