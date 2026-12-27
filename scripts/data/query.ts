const BATCH = 300
const TRIES = 6
/** Answers take a second or two, but some never come, and asking again helps. */
const PATIENCE_MS = 10_000
/** The query service allows a few requests at once. */
const AT_ONCE = 2

const wait = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

export type Row = Record<string, string | undefined>
interface Answer {
  results: { bindings: Record<string, { value: string }>[] }
}

async function send(query: string): Promise<Answer> {
  const response = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'history-data-script/1.0' },
    body: new URLSearchParams({ query }),
    signal: AbortSignal.timeout(PATIENCE_MS),
  })
  if (response.ok) return response.json()
  const seconds = Number(response.headers.get('retry-after'))
  if (seconds) {
    console.log(`Wikidata asks to wait ${seconds} seconds`)
    await wait(seconds)
  }
  throw new Error(`Wikidata answered ${response.status}: ${(await response.text()).slice(0, 300)}`)
}

/** Asks the Wikidata query service about a list of items, a batch at a time. */
export async function ask(ids: string[], query: (values: string) => string, batch = BATCH): Promise<Row[]> {
  const batches: string[][] = []
  for (let i = 0; i < ids.length; i += batch) batches.push(ids.slice(i, i + batch))
  const answers: Row[][] = []
  const next = batches.entries()
  async function work() {
    for (const [index, list] of next) {
      const text = query(list.map((id) => `wd:${id}`).join(' '))
      let answer: Answer | undefined
      for (let tries = 1; !answer; tries++) {
        // An answer can also be cut off halfway, when the service runs out of time.
        answer = await send(text).catch(async (error) => {
          if (tries === TRIES) throw error
          console.warn(`Asking again: ${String(error).slice(0, 100)}`)
          await wait(3 * tries)
          return undefined
        })
      }
      answers[index] = answer.results.bindings.map((row) =>
        Object.fromEntries(Object.entries(row).map(([key, { value }]) => [key, value.replace(/^.*\/(entity|statement)\//, '')])),
      )
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return answers.flat()
}
