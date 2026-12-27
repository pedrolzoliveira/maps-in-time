import { RELIGIONS } from '../../data/religions.ts'

/** A religion that a source lists for a state. */
export interface Listed {
  name: string
  /** The first and last year, where the source gives them. */
  from?: number
  to?: number
  /** From 0 to 100, where the source gives it. */
  percent?: number
  /** Set where the source calls it a minority. */
  minor?: boolean
}

/** Reads the fields of the first infobox in the source text of an article. */
export function readInfobox(text: string): Record<string, string> {
  const start = text.search(/\{\{\s*infobox/i)
  const fields: Record<string, string> = {}
  if (start === -1) return fields
  const add = (part: string) => {
    const equals = part.indexOf('=')
    if (equals !== -1) fields[part.slice(0, equals).trim().toLowerCase()] = part.slice(equals + 1).trim()
  }
  let depth = 0
  let from = start
  for (let i = start; i < text.length; i++) {
    const pair = text.slice(i, i + 2)
    if (pair === '{{' || pair === '[[') {
      depth++
      i++
    } else if (pair === '}}' || pair === ']]') {
      depth--
      if (!depth) {
        add(text.slice(from, i))
        break
      }
      i++
    } else if (text[i] === '|' && depth === 1) {
      add(text.slice(from, i))
      from = i + 1
    }
  }
  return fields
}

/** Turns the source text of a field into plain lines, one for each item where it is a list. */
export function toLines(value: string): string[] {
  let text = value
    .replace(/<!--.*?-->/gs, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref.*?<\/ref>/gis, '')
    .replace(/\{\{\s*(efn|refn|sfn|cn|citation needed|note|r\b|notetag)[^{}]*(\{\{[^{}]*\}\}[^{}]*)*\}\}/gi, '')
    .replace(/\[\[(?:file|image):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+ ?([^\]]*)\]/g, '$1')
  // The items of a list template are divided by bars, and the other templates only change how text looks.
  for (let before = ''; before !== text; ) {
    before = text
    text = text.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const [name, ...rest] = inner.split('|')
      const items = rest.filter((part) => !/^\s*[\w-]+\s*=/.test(part))
      return /list|^\s*(ubl|hlist|flatlist)/i.test(name) ? `\n${items.join('\n')}\n` : items.join(' ')
    })
  }
  return text
    .replace(/<br[^>]*>|<\/?(li|div|p)[^>]*>/gi, '\n')
    .replace(/<[^>]+>|'{2,}/g, '')
    .replace(/&nbsp;|&thinsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

/** Reads "988", "1520s", "the 7th century" or "1000 BC". A century counts from its first year. */
function readYear(text: string): number | undefined {
  const century = /(\d+)(?:st|nd|rd|th)[ -]centur(?:y|ies)( bce?)?/i.exec(text)
  if (century) return century[2] ? -Number(century[1]) * 100 : (Number(century[1]) - 1) * 100 + 1
  const year = /\b(\d{3,4})s?\b(\s*bce?\b)?/i.exec(text)
  if (year) return year[2] ? -Number(year[1]) : Number(year[1])
}

const YEAR = String.raw`(?:c(?:a|irca)?\.?\s*|the\s+|early\s+|late\s+|mid-?\s*|about\s+)*(?:\d+(?:st|nd|rd|th)[ -]centur(?:y|ies)|\d{3,4}s?)(?:\s*bce?\b)?`
const SINCE = new RegExp(String.raw`(?:since|from|after)\s+(?:the\s+)?(${YEAR})`, 'i')
const UNTIL = new RegExp(String.raw`(?:until|till|before|to|prior to|up to)\s+(?:the\s+)?(${YEAR})`, 'i')
const RANGE = new RegExp(String.raw`\(\s*(${YEAR})\s*[–-]\s*(${YEAR})\s*\)`, 'i')

/** The years that follow the name of a religion, such as "(until 1520s)". */
function readYears(text: string): Pick<Listed, 'from' | 'to'> {
  const [, first, last] = RANGE.exec(text) ?? []
  const from = readYear(first ?? SINCE.exec(text)?.[1] ?? '')
  const to = readYear(last ?? UNTIL.exec(text)?.[1] ?? '')
  return { ...(from && { from }), ...(to && { to }) }
}

/** Finds the known religions in a line, in the order it names them. */
function findReligions(line: string) {
  let rest = line
  const found: { name: string; at: number; end: number }[] = []
  for (const { name, pattern } of RELIGIONS) {
    const all = new RegExp(pattern.source, 'gi')
    rest = rest.replace(all, (match: string, ...more) => {
      const at = more.find((value) => typeof value === 'number') as number
      // Hidden from the general names, together with the rest of the word and what kind of thing it is.
      const tail = /^[\p{L}’']*(\s+(islam|buddhism|christian(ity)?|church(es)?|religions?|orthodoxy|faith))?/iu.exec(rest.slice(at + match.length))![0]
      if (!found.some((other) => other.at < at + match.length + tail.length && at < other.end)) found.push({ name, at, end: at + match.length + tail.length })
      return ' '.repeat(match.length)
    })
  }
  return found.sort((a, b) => a.at - b.at)
}

/** Reads the religions out of the infobox field that lists them. */
export function readReligions(value: string): Listed[] {
  const listed: Listed[] = []
  let minor = false
  for (const line of toLines(value)) {
    if (/minorit/i.test(line) && !findReligions(line.slice(0, line.search(/minorit/i))).length) minor = true
    else if (/majorit|official|dominant/i.test(line)) minor = false
    const percent = /(\d+(?:\.\d+)?)\s*(?:[–-]\s*(\d+(?:\.\d+)?)\s*)?%/.exec(line)
    // Deeper items of a tree are parts of the item above them, which already counts.
    if (percent && /^\*{2,}/.test(line)) continue
    const found = findReligions(line)
    const late = line.search(/minorit/i)
    for (const [i, { name, at, end }] of (percent ? found.slice(0, 1) : found).entries()) {
      const years = readYears(line.slice(end, found[i + 1]?.at))
      const known = listed.find((other) => other.name === name)
      if (known) {
        if (!years.from) delete known.from
        if (!years.to) delete known.to
        continue
      }
      listed.push({
        name,
        ...years,
        ...(percent && { percent: percent[2] ? (Number(percent[1]) + Number(percent[2])) / 2 : Number(percent[1]) }),
        ...((minor || (late !== -1 && at > late)) && { minor: true }),
      })
    }
  }
  return listed
}
