/** Something the Wikipedia article about a war says about one year, in the article's own words. */
export interface Passage {
  text: string
  /** The heading it is under. Missing for the introduction. */
  section?: string
}

const MOST = 4
const [SHORTEST, LONGEST] = [40, 450]
/** Parts of an article that aren't about the course of the war. */
const SKIPPED =
  /^(see also|notes?|references|(primary )?sources|citations|footnotes|bibliography|further reading|external links|historiography|legacy|in popular culture|popular culture|commemoration|memorials?|etymology|names?|terminology|background|media|.*\bin (film|fiction|literature)\b.*)/i
/** Words that point back to something a single sentence leaves out. */
const POINTS_BACK = /^(he|she|it|its|they|their|his|her|this|these|those|that|such|however|but|also|both|here|there|meanwhile|as a result|the latter|the former)\b/i
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
/** The sentence splitter stops at these, although the sentence goes on. */
const ABBREVIATED = /(?:\b(?:Gen|Lt|Col|Maj|Capt|Sgt|Adm|Dr|Mr|Mrs|St|No|vs|c|ca|approx|Mt|Ft|Brig|Cmdr)|\b[A-Z])\.\s*$/

const splitter = new Intl.Segmenter('en', { granularity: 'sentence' })

export function toSentences(paragraph: string): string[] {
  const sentences: string[] = []
  for (const { segment } of splitter.segment(paragraph)) {
    const before = sentences.at(-1)
    if (before !== undefined && ABBREVIATED.test(before)) sentences[sentences.length - 1] = before + segment
    else sentences.push(segment)
  }
  return sentences.map((sentence) => sentence.trim())
}

/** Finds a year in a text. A number below 1000 could be anything, so it needs a word that makes it a year. */
export function mentions(year: number): RegExp {
  const number = String(Math.abs(year))
  if (year >= 1000) return new RegExp(`(?<![\\d,.])${number}(?![\\d%]|,\\d)`)
  const era = year < 0 ? 'BCE?' : 'AD|CE'
  const dated = `(?:\\b(?:[Ii]n|[Bb]y|[Uu]ntil|[Ss]ince|early|late|spring|summer|autumn|winter|year|of|${MONTHS})) ${number}(?=[,.;:)]|$)`
  const other = year < 0 ? '(?!\\s*(?:AD|CE)\\b)' : '(?!\\s*BC)'
  return new RegExp(`(?<![\\d,.])${number}(?:[–-]\\d+)?\\s?(?:${era})\\b|${year > 0 ? `\\bAD ${number}\\b|` : ''}${dated}${other}`)
}

/** Picks the sentences of an article that say what happened in each year. Years it says nothing about are left out. */
export function toChronicle(article: string, years: number[]): Map<number, Passage[]> {
  const sentences: (Passage & { order: number })[] = []
  let section: string | undefined
  let skipped = false
  for (const line of article.split('\n')) {
    const [, level, title] = /^(={2,})\s*(.+?)\s*\1$/.exec(line.trim()) ?? []
    if (title) {
      section = title
      // A smaller heading belongs to the larger one above it.
      if (level.length === 2) skipped = SKIPPED.test(title)
    } else if (!skipped) {
      for (const text of toSentences(line)) sentences.push({ text, section, order: sentences.length })
    }
  }

  const chronicle = new Map<number, Passage[]>()
  for (const year of years) {
    const pattern = mentions(year)
    const found = sentences.flatMap((sentence) => {
      const { text, section, order } = sentence
      const at = text.search(pattern)
      // The first sentence only says what the war was, which the reader has just seen.
      if (order === 0 || at === -1 || text.length < SHORTEST || text.length > LONGEST) return []
      const otherYears = new Set(text.match(/(?<![\d,.])[12]\d{3}(?!\d)/g)).size > (Math.abs(year) < 1000 ? 0 : 1)
      const score = (section ? 0 : 2) + (at < 30 ? 1 : 0) - (otherYears ? 2 : 0) - (POINTS_BACK.test(text) ? 2 : 0)
      return [{ ...sentence, score }]
    })
    const best = found.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, MOST)
    if (best.length)
      chronicle.set(year, best.sort((a, b) => a.order - b.order).map(({ text, section }) => ({ text, ...(section && { section }) })))
  }
  return chronicle
}
