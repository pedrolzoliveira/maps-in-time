import { create } from './dom.ts'
import type { Entry, Result } from './search.ts'
import { formatRange } from './timeline.ts'

/** A text box that lists matching states while typing. */
export function createSearchBox(root: HTMLElement, search: (query: string) => Result[], onPick: (entry: Entry) => void) {
  const input = root.querySelector('input')!
  const list = root.querySelector('ul')!
  const message = root.querySelector('p')!
  let results: Result[] = []
  let active = 0

  function activate(index: number) {
    list.children[active]?.setAttribute('aria-selected', 'false')
    active = index
    const option = list.children[active] as HTMLElement | undefined
    if (!option) return input.removeAttribute('aria-activedescendant')
    option.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', option.id)
    // Scrolling only the list, because scrollIntoView can move the whole page on a phone.
    const { offsetTop, offsetHeight } = option
    if (offsetTop < list.scrollTop) list.scrollTop = offsetTop
    else if (offsetTop + offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = offsetTop + offsetHeight - list.clientHeight
    }
  }

  function pick(index: number) {
    const { entry } = results[index]
    input.value = ''
    // Leaving the box also puts away the keyboard on a phone.
    input.blur()
    onPick(entry)
  }

  function render(shown: Result[]) {
    results = shown
    list.replaceChildren(
      ...results.map(({ entry, hint }, index) => {
        const option = create('li', '')
        option.id = `result-${index}`
        option.role = 'option'
        option.append(create('span', 'name', entry.name), create('span', 'range', formatRange(entry.from, entry.to)))
        if (hint) option.append(create('span', 'hint', hint))
        option.addEventListener('click', () => pick(index))
        return option
      }),
    )
    list.hidden = !results.length
    list.scrollTop = 0
    input.setAttribute('aria-expanded', String(results.length > 0))
    activate(0)
  }

  const close = () => {
    render([])
    message.textContent = ''
  }
  const update = () => {
    render(search(input.value))
    message.textContent = input.value.trim() && !results.length ? 'Nothing in the data has that name.' : ''
  }

  input.addEventListener('input', update)
  input.addEventListener('focus', update)
  input.addEventListener('blur', close)
  // Pressing on the list would take the focus from the box and close the list before the click.
  list.addEventListener('mousedown', (event) => event.preventDefault())
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) {
      // The first Escape clears the search, and the next one closes the panel.
      event.stopPropagation()
      event.preventDefault()
      input.value = ''
      close()
    }
    if (!results.length || event.isComposing) return
    if (event.key === 'ArrowDown') activate((active + 1) % results.length)
    else if (event.key === 'ArrowUp') activate((active - 1 + results.length) % results.length)
    else if (event.key === 'Enter') pick(active)
    else return
    event.preventDefault()
  })
}
