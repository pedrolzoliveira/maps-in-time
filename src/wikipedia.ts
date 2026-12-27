import { type Passage, toChronicle } from './chronicle.ts'

export interface Preview {
  title: string
  /** The first paragraph of the article. */
  text: string
  image?: { url: string; width: number; height: number; page: string }
}

/** The data gives an English page title, or in one case an address such as "id.wikipedia.org/wiki/Page". */
function locate(page: string): { host: string; title: string } {
  const [, host, title] = /^(\w+\.wikipedia\.org)\/wiki\/(.+)$/.exec(page) ?? []
  return host ? { host, title } : { host: 'en.wikipedia.org', title: page }
}

const articleUrl = (host: string, title: string) =>
  `https://${host}/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`

export function wikipediaUrl(page: string): string {
  const { host, title } = locate(page)
  return articleUrl(host, title)
}

export function previewUrl(page: string): string {
  const { host, title } = locate(page)
  const query = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    redirects: '1',
    prop: 'extracts|pageimages|pageprops',
    exintro: '1',
    explaintext: '1',
    piprop: 'thumbnail|name',
    pithumbsize: '500', // One of the sizes Wikimedia keeps ready.
    ppprop: 'disambiguation',
    titles: title.replaceAll('_', ' '),
  })
  return `https://${host}/w/api.php?${query}`
}

/** Asks for the text of a whole article, with its headings. */
export const articleTextUrl = (title: string) =>
  `https://en.wikipedia.org/w/api.php?${new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1', prop: 'extracts', explaintext: '1', titles: title,
  })}`

interface Answer {
  query?: {
    pages?: {
      title: string
      extract?: string
      thumbnail?: { source: string; width: number; height: number }
      pageimage?: string
      pageprops?: { disambiguation?: string }
    }[]
  }
}

/** Returns undefined for a missing page, a page with no text, and a list of pages with similar names. */
export function readPreview(answer: Answer, host = 'en.wikipedia.org'): Preview | undefined {
  const page = answer.query?.pages?.[0]
  const text = page?.extract?.trim().split('\n')[0]
  if (!page || !text || page.pageprops?.disambiguation !== undefined) return
  const { title, thumbnail, pageimage } = page
  return {
    title,
    text,
    ...(thumbnail &&
      pageimage && {
        image: {
          url: thumbnail.source,
          width: thumbnail.width,
          height: thumbnail.height,
          page: articleUrl(host, `File:${pageimage}`),
        },
      }),
  }
}

const loaded = new Map<string, Preview | undefined>()

export const cachedPreview = (page: string) => ({ ready: loaded.has(page), preview: loaded.get(page) })

/** Failures are not remembered, so that a page is tried again the next time it is shown. */
export async function loadPreview(page: string, signal: AbortSignal): Promise<Preview | undefined> {
  const response = await fetch(previewUrl(page), { signal })
  if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`)
  const preview = readPreview(await response.json(), locate(page).host)
  loaded.set(page, preview)
  return preview
}

const texts = new Map<string, string>()

/** What the article about a war says about each year. */
export async function loadChronicle(title: string, years: number[], signal: AbortSignal): Promise<Map<number, Passage[]>> {
  let text = texts.get(title)
  if (text === undefined) {
    const response = await fetch(articleTextUrl(title), { signal })
    if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`)
    text = ((await response.json()) as Answer).query?.pages?.[0]?.extract ?? ''
    texts.set(title, text)
  }
  return toChronicle(text, years)
}
