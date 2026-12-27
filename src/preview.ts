import { create, externalLink } from './dom.ts'
import { cachedPreview, loadPreview, type Preview, wikipediaUrl } from './wikipedia.ts'

/** Waits a moment before asking Wikipedia, so that moving quickly through the years doesn't flood it. */
const WAIT_MS = 250

/** The image and first lines of a Wikipedia article. The link to it always shows, even if loading fails. */
export function createPreview(onResize: () => void) {
  const root = create('div', 'preview')
  let shown: string | undefined
  let loading: AbortController | undefined

  function render(page: string, preview?: Preview) {
    root.className = 'preview'
    const more = externalLink(preview ? 'Read more on Wikipedia' : 'Read about it on Wikipedia', wikipediaUrl(page))
    if (!preview) return root.replaceChildren(more)

    const { title, text, image } = preview
    const credit = create('p', 'credit', `From “${title}”, `)
    credit.append(externalLink('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'))
    root.replaceChildren(create('p', 'text', text), more, credit)
    if (image) {
      const picture = create('img', '')
      picture.src = image.url
      picture.width = image.width
      picture.height = image.height
      picture.alt = `Lead image of the Wikipedia article “${title}”`
      picture.addEventListener('error', () => {
        picture.remove()
        imageCredit.remove()
        onResize()
      })
      const imageCredit = create('span', '', ' · ')
      imageCredit.append(externalLink('Image details', image.page))
      root.prepend(picture)
      credit.append(imageCredit)
    }
  }

  return {
    root,
    show(page?: string) {
      if (page === shown) return
      shown = page
      loading?.abort()
      if (!page) return root.replaceChildren()

      const { ready, preview } = cachedPreview(page)
      if (ready) return render(page, preview)

      render(page)
      root.classList.add('loading')
      const { signal } = (loading = new AbortController())
      setTimeout(async () => {
        if (signal.aborted) return
        const result = await loadPreview(page, signal).catch((error) => {
          if (!signal.aborted) console.warn('No Wikipedia preview:', error)
        })
        if (signal.aborted) return
        render(page, result ?? undefined)
        onResize()
      }, WAIT_MS)
    },
  }
}
