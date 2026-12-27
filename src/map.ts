import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { feature } from 'topojson-client'
import type { MultiPolygon, Polygon } from 'geojson'
import type { Topology } from 'topojson-specification'
import landUrl from 'world-atlas/land-50m.json?url'
import { unwrapLand } from './land.ts'
import type { Disputes } from './disputes.ts'
import type { Box, Snapshot } from './territories.ts'

maplibregl.setWorkerUrl(workerUrl)

const EMPTY = { type: 'FeatureCollection' as const, features: [] }
const CREDIT =
  'Approximate borders from <a href="https://github.com/Seshat-Global-History-Databank/cliopatria">Cliopatria</a>, ' +
  '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified. ' +
  'Land from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.'

/** Diagonal stripes that repeat without a seam. */
function stripes(): ImageData {
  const size = 16
  const image = new ImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x + y) % 8 < 3) image.data.set([43, 47, 51, 150], (y * size + x) * 4)
    }
  }
  return image
}

const LABEL_FONT = 'Alegreya Sans'
const LONG_PRESS_MS = 500

type Place = [number, number]

export interface WorldMap {
  draw(snapshot: Snapshot, year: number): void
  /** Marks a place, or removes the mark. */
  mark(place?: Place): void
  /** Makes states or whole empires stand out, or none. The place is kept in view when the map gets smaller. */
  highlight(names?: string[], place?: Place): void
  /** Outlines a piece of land, or removes the outline. */
  outline(land?: Polygon | MultiPolygon): void
  /** Keeps these states and empires in full color and fades the rest. */
  spotlight(names: string[]): void
  /** Moves the map to show a box. */
  goTo(box: Box): void
}

export async function createMap(
  container: string,
  disputes: Disputes,
  onClick: (place: Place) => void,
  /** A right click, or a long press on a touch screen. */
  onPlace: (place: Place) => void,
): Promise<WorldMap> {
  const [land] = await Promise.all([
    fetch(landUrl).then((response) => response.json() as Promise<Topology>),
    // Names are drawn on a canvas, so the font has to be ready first. The letters pull in its extended set.
    document.fonts.load(`500 16px "${LABEL_FONT}"`, 'aāễ'),
  ])

  const map = new maplibregl.Map({
    container,
    // A phone is too narrow for the whole world, so it opens on Europe, Africa and western Asia.
    ...(window.innerWidth > 700 ? { bounds: [-130, -52, 160, 72] } : { center: [25, 28], zoom: 1 }),
    minZoom: 0.3,
    maxZoom: 7,
    dragRotate: false,
    pitchWithRotate: false,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        land: { type: 'geojson', data: unwrapLand(feature(land, land.objects.land)) },
        borders: { type: 'geojson', data: EMPTY },
        labels: { type: 'geojson', data: EMPTY },
        empires: { type: 'geojson', data: EMPTY },
        disputes: { type: 'geojson', data: disputes },
        outline: { type: 'geojson', data: EMPTY },
      },
      layers: [
        { id: 'sea', type: 'background', paint: { 'background-color': '#dbe4e6' } },
        { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#f1eee4' } },
        { id: 'territories', type: 'fill', source: 'borders', paint: { 'fill-color': ['get', 'color'] } },
        {
          id: 'borders',
          type: 'line',
          source: 'borders',
          layout: { 'line-join': 'round' },
          paint: { 'line-color': '#fbfaf5', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 2] },
        },
        {
          id: 'highlight',
          type: 'line',
          source: 'borders',
          filter: ['==', ['get', 'name'], ''],
          layout: { 'line-join': 'round' },
          paint: { 'line-color': '#2b2f33', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 3] },
        },
        {
          id: 'highlight-empire',
          type: 'line',
          source: 'empires',
          filter: ['==', ['get', 'whole'], ''],
          layout: { 'line-join': 'round' },
          paint: { 'line-color': '#2b2f33', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.4, 6, 3] },
        },
        {
          id: 'outline',
          type: 'line',
          source: 'outline',
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': '#8a3f2b',
            'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 6, 3],
            'line-dasharray': [2.5, 1.5],
          },
        },
        {
          id: 'names',
          type: 'symbol',
          source: 'labels',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': [LABEL_FONT],
            'text-size': [
              'interpolate', ['linear'], ['zoom'],
              1, ['interpolate', ['linear'], ['sqrt', ['get', 'size']], 0, 10, 50, 16],
              6, ['interpolate', ['linear'], ['sqrt', ['get', 'size']], 0, 14, 50, 26],
            ],
            'text-max-width': 7,
            'text-padding': 4,
            // Larger territories get their names placed first.
            'symbol-sort-key': ['-', 0, ['get', 'size']],
          },
          paint: { 'text-color': '#2b2f33', 'text-halo-color': 'rgba(251, 250, 245, 0.75)', 'text-halo-width': 1.2 },
        },
      ],
    },
  })
  map.touchZoomRotate.disableRotation()
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: CREDIT }), 'top-right')
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')

  // Small territories have no room for a name, so pointing at one shows it.
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 })
  const showName = (event: maplibregl.MapMouseEvent) => {
    const under = map.queryRenderedFeatures(event.point, { layers: ['territories', 'disputes'] })
    const { name, whole } = under.find(({ layer }) => layer.id === 'territories')?.properties ?? {}
    const territory = name === whole ? name : `${name} (${whole})`
    const dispute = under.find(({ layer }) => layer.id === 'disputes')?.properties.name
    const text = [territory, dispute && `${dispute}, disputed`].filter(Boolean).join(' · ')
    if (text) popup.setLngLat(event.lngLat).setText(text).addTo(map)
    else popup.remove()
  }
  map.on('mousemove', showName)
  const toPlace = ({ lngLat }: { lngLat: maplibregl.LngLat }): Place => {
    const { lng, lat } = lngLat.wrap()
    return [lng, lat]
  }
  // iPhones have no event for a long press, so it is timed here.
  let press: number | undefined
  let pressed = false
  const cancelPress = () => {
    clearTimeout(press)
    press = undefined
  }
  map.on('touchstart', (event) => {
    cancelPress()
    pressed = false
    if (event.points.length > 1) return
    press = window.setTimeout(() => {
      press = undefined
      pressed = true
      onPlace(toPlace(event))
    }, LONG_PRESS_MS)
  })
  for (const type of ['touchend', 'touchcancel', 'movestart'] as const) map.on(type, cancelPress)
  map.on('contextmenu', (event) => {
    event.preventDefault()
    // Android sends this for a long press.
    if (press !== undefined) pressed = true
    cancelPress()
    onPlace(toPlace(event))
  })
  map.on('click', (event) => {
    // Lifting the finger after a long press can also count as a click, which would replace the place just picked.
    if (!pressed) onClick(toPlace(event))
    pressed = false
  })
  map.on('mouseout', () => popup.remove())

  await map.once('load')
  map.addImage('stripes', stripes(), { pixelRatio: 2 })
  map.addLayer(
    { id: 'disputes', type: 'fill', source: 'disputes', paint: { 'fill-pattern': 'stripes' } },
    'borders',
  )
  const source = (id: string) => map.getSource(id) as maplibregl.GeoJSONSource

  const dot = document.createElement('div')
  dot.className = 'place'
  const marker = new maplibregl.Marker({ element: dot })
  let kept: Place | undefined
  // Opening the panel makes the map smaller, which can push the selected place out of view.
  map.on('resize', () => {
    if (kept && !map.isMoving() && !map.getBounds().contains(kept)) map.easeTo({ center: kept })
  })

  const isOneOf = (names: string[], property: 'name' | 'whole'): maplibregl.ExpressionSpecification =>
    ['in', ['get', property], ['literal', names]]

  /** Fades every state that is not in the list, or none without a list. */
  function fade(names: string[] | undefined, fills: number, labels: number) {
    const others = (opacity: number): maplibregl.ExpressionSpecification | number =>
      names ? ['case', ['any', isOneOf(names, 'name'), isOneOf(names, 'whole')], 1, opacity] : 1
    map.setPaintProperty('territories', 'fill-opacity', others(fills))
    map.setPaintProperty('names', 'text-opacity', others(labels))
  }

  return {
    draw({ borders, labels, empires }, year) {
      popup.remove()
      map.setFilter('disputes', ['all', ['<=', ['get', 'from'], year], ['>=', ['get', 'to'], year]])
      source('borders').setData(borders)
      source('labels').setData(labels)
      source('empires').setData(empires)
    },
    mark(place) {
      kept = place
      if (place) marker.setLngLat(place).addTo(map)
      else marker.remove()
    },
    highlight(names, place) {
      kept = place
      fade(names, 0.3, 0.55)
      // An empire gets one line around all of it, so its parts must not get their own.
      map.setFilter('highlight', [
        'all',
        isOneOf(names ?? [], 'name'),
        ['!', ['all', ['get', 'inEmpire'], isOneOf(names ?? [], 'whole')]],
      ])
      map.setFilter('highlight-empire', isOneOf(names ?? [], 'whole'))
    },
    outline(land) {
      source('outline').setData(land ? { type: 'Feature', properties: {}, geometry: land } : EMPTY)
    },
    spotlight(names) {
      fade(names, 0.15, 0.35)
    },
    goTo(box) {
      // The panel may have just opened, so the map has to learn its new size first.
      map.resize()
      const { clientWidth, clientHeight } = map.getContainer()
      map.fitBounds(box, { padding: Math.min(clientWidth, clientHeight) / 6, maxZoom: 5 })
    },
  }
}
