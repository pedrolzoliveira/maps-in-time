import { create } from './dom.ts'
import type { LandSection, ListedLand } from './lands.ts'
import { formatYear } from './timeline.ts'

const SHORT = 6

/** A list of the lands that stand out in the chosen year, which stays open while the year changes. */
export function createLandList(
  root: HTMLElement,
  toggle: HTMLButtonElement,
  sectionsIn: (year: number) => LandSection[],
  /** Says what the list covers, because land that is missing from it can still have been occupied or disputed. */
  coverage: string,
  onPick: (land: ListedLand) => void,
) {
  const heading = create('h2', '')
  const close = create('button', 'close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Close the list')
  const content = create('div', 'sections')
  root.replaceChildren(heading, close, content)
  const expanded = new Set<string>()
  let year = 0

  function render() {
    heading.textContent = `Occupied, claimed or disputed in ${formatYear(year)}`
    content.replaceChildren(...sectionsIn(year).map(renderSection), create('p', 'tip', coverage))
  }

  function renderSection(section: LandSection) {
    const { title, lands } = section
    const box = create('section', '')
    box.append(create('h3', '', lands.length ? `${title} (${lands.length})` : title))
    if (!lands.length) {
      box.append(create('p', '', `None marked in ${formatYear(year)}.`))
      return box
    }
    const items = create('ul', '')
    items.append(
      ...(expanded.has(title) ? lands : lands.slice(0, SHORT)).map((land) => {
        const button = create('button', '')
        button.type = 'button'
        button.append(create('strong', '', land.name), create('span', '', land.detail))
        button.addEventListener('click', () => onPick(land))
        const item = create('li', '')
        item.append(button)
        return item
      }),
    )
    box.append(items)
    if (lands.length > SHORT) {
      const more = create('button', 'more', expanded.has(title) ? 'Show fewer' : `Show ${lands.length - SHORT} more`)
      more.type = 'button'
      more.addEventListener('click', () => {
        if (!expanded.delete(title)) expanded.add(title)
        const next = renderSection(section)
        box.replaceWith(next)
        next.querySelector<HTMLElement>('.more')!.focus()
      })
      box.append(more)
    }
    return box
  }

  function setOpen(open: boolean) {
    if (open) render()
    root.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
  }

  toggle.addEventListener('click', () => {
    if (!root.hidden) return setOpen(false)
    setOpen(true)
    content.scrollTop = 0
    close.focus()
  })
  close.addEventListener('click', () => {
    setOpen(false)
    toggle.focus()
  })

  return {
    update(next: number) {
      if (next === year) return
      year = next
      if (!root.hidden) render()
    },
    isOpen: () => !root.hidden,
    close: () => setOpen(false),
  }
}
