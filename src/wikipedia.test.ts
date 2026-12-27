import assert from 'node:assert/strict'
import { test } from 'node:test'
import { previewUrl, readPreview, wikipediaUrl } from './wikipedia.ts'

test('links to the article', () => {
  assert.equal(wikipediaUrl('Kingdom of Hawaiʻi'), 'https://en.wikipedia.org/wiki/Kingdom_of_Hawai%CA%BBi')
  assert.equal(wikipediaUrl('id.wikipedia.org/wiki/X_Y'), 'https://id.wikipedia.org/wiki/X_Y')
})

test('asks the right Wikipedia for the article', () => {
  const english = new URL(previewUrl('Timurid Empire'))
  assert.deepEqual([english.host, english.searchParams.get('titles')], ['en.wikipedia.org', 'Timurid Empire'])
  const indonesian = new URL(previewUrl('id.wikipedia.org/wiki/X_Y'))
  assert.deepEqual([indonesian.host, indonesian.searchParams.get('titles')], ['id.wikipedia.org', 'X Y'])
})

const answer = (page: object) => ({ query: { pages: [{ title: 'Page', ...page }] } })

test('takes the first paragraph and the image', () => {
  const thumbnail = { source: 'https://upload.wikimedia.org/x.png', width: 500, height: 300 }
  assert.deepEqual(readPreview(answer({ extract: 'First.\nSecond.', thumbnail, pageimage: 'A_map.png' })), {
    title: 'Page',
    text: 'First.',
    image: { url: thumbnail.source, width: 500, height: 300, page: 'https://en.wikipedia.org/wiki/File%3AA_map.png' },
  })
})

test('has no preview for missing, empty and disambiguation pages', () => {
  const pages = [{ missing: true }, { extract: '' }, { extract: 'X may refer to:', pageprops: { disambiguation: '' } }]
  for (const page of pages) assert.equal(readPreview(answer(page)), undefined)
  assert.equal(readPreview({}), undefined)
})
