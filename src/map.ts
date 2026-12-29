import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { feature } from 'topojson-client'
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import type { WarEvent } from '../scripts/data/warlist.ts'
import type { Topology } from 'topojson-specification'
import landUrl from 'world-atlas/land-50m.json?url'
import { isOnLand, unwrapLand } from './land.ts'
import type { Disputes } from './disputes.ts'
import { claimLabels, type Claims, listNames } from './claims.ts'
import { type Occupied, statusOf } from './control.ts'
import { circleAround } from './around.ts'
import { NORTH, SOUTH } from './heat.ts'
import { type Box, labelFor, type Snapshot } from './territories.ts'

maplibregl.setWorkerUrl(workerUrl)

const EMPTY = { type: 'FeatureCollection' as const, features: [] }
const CREDIT =
  'Approximate borders from <a href="https://github.com/Seshat-Global-History-Databank/cliopatria">Cliopatria</a>, ' +
  '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified. ' +
  'Land from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.'

/** Diagonal stripes that repeat without a seam. */
function stripes(color: [number, number, number, number], width: number, rising: boolean): ImageData {
  const size = 16
  const image = new ImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((rising ? x + y : x - y + size) % 8 < width) image.data.set(color, (y * size + x) * 4)
    }
  }
  return image
}

/** Dots that repeat without a seam. */
function dots(color: [number, number, number, number]): ImageData {
  const size = 16
  const image = new ImageData(size, size)
  for (const [x, y] of [[3, 3], [11, 11]])
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) image.data.set(color, ((y + dy) * size + x + dx) * 4)
  return image
}

const LABEL_FONT = 'Alegreya Sans'
const LONG_PRESS_MS = 500
/** Only the best known events of a year are named, so that the names of the states stay readable. */
const MOST_NAMED = 12

type Place = [number, number]

/** What the map shows by its colors. */
export type Coloring = 'borders' | 'population' | 'religions'

/** Marks on the land that only make sense between the colors of the states. */
const LAND_MARKS = ['disputes', 'occupied', 'occupied-borders', 'occupied-names', 'claims', 'claim-borders', 'claim-names']
const NO_DATA = '#d5d2c9'

/** Rows of colored squares, which repeat without a seam. */
function mosaic(rows: string[][]): ImageData {
  const square = 8
  const canvas = document.createElement('canvas')
  canvas.width = rows[0].length * square
  canvas.height = rows.length * square
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  rows.forEach((colors, y) =>
    colors.forEach((color, x) => {
      context.fillStyle = color
      context.fillRect(x * square, y * square, square, square)
    }),
  )
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

export interface WorldMap {
  draw(snapshot: Snapshot, year: number): void
  /** Marks a place, or removes the mark. */
  mark(place?: Place): void
  /** Draws the occupied lands over the borders. */
  occupy(occupied: Occupied): void
  /** All land, whoever held it. */
  ground: FeatureCollection
  /** The part of the world on the screen. */
  view(): Box
  /** Whether a place is on land, held by a state or not. */
  isLand(place: Place): boolean
  /**
   * Makes states or whole empires stand out, or none, with a dashed line around satellites. The claims of the claimants
   * stay clear too. The place is kept in view when the map gets smaller.
   */
  highlight(names?: string[], place?: Place, satellites?: string[], claimants?: string[]): void
  /** Outlines a piece of land, or removes the outline. */
  outline(land?: Polygon | MultiPolygon): void
  /** Draws a circle around everything within a distance of a place, in km, or removes it. */
  circle(place?: Place, reach?: number): void
  /** Keeps these states and empires in full color and fades the rest. */
  spotlight(names: string[]): void
  /** Marks where battles and other events happened, or removes the marks. */
  events(list?: WarEvent[]): void
  /** Changes what the colors show. Under the pointer, a note about a territory follows its name. */
  colorBy(coloring: Coloring, noteOf?: (index: number) => string | undefined): void
  /** Shows or hides the borders and names of the states over the population. */
  showStates(visible: boolean): void
  /** Shows a picture of where people lived. */
  heat(picture: ImageData): void
  /** Colors the states by their religions, in rows of squares. A single square fills the state. */
  religions(squaresOf: (index: number) => string[][]): void
  /** Moves the map to show a box. */
  goTo(box: Box): void
}

/** Names each occupied land, and says that it was occupied. */
function occupiedLabels({ features }: Occupied) {
  return {
    type: 'FeatureCollection' as const,
    features: features.map((shape) => {
      const { name, relation, holder, whole, from, to } = shape.properties
      const label = labelFor(shape)
      return {
        ...label,
        properties: { name: relation ? name : `${name}\n(occupied)`, holder, whole, from, to, size: label.properties.size },
      }
    }),
  }
}

export async function createMap(
  container: string,
  disputes: Disputes,
  claims: Claims,
  onClick: (place: Place) => void,
  /** A right click, or a long press on a touch screen. */
  onPlace: (place: Place) => void,
  /** A click on the mark of an event. */
  onEvent: (event: WarEvent) => void,
): Promise<WorldMap> {
  const [land] = await Promise.all([
    fetch(landUrl).then((response) => response.json() as Promise<Topology>),
    // Names are drawn on a canvas, so the font has to be ready first. The letters pull in its extended set.
    document.fonts.load(`500 16px "${LABEL_FONT}"`, 'aāễ'),
  ])

  const ground = unwrapLand(feature(land, land.objects.land))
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
        land: { type: 'geojson', data: ground },
        borders: { type: 'geojson', data: EMPTY },
        labels: { type: 'geojson', data: EMPTY },
        beliefs: { type: 'geojson', data: EMPTY },
        empires: { type: 'geojson', data: EMPTY },
        disputes: { type: 'geojson', data: disputes },
        claims: { type: 'geojson', data: claims },
        claimLabels: { type: 'geojson', data: EMPTY },
        occupied: { type: 'geojson', data: EMPTY },
        occupiedLabels: { type: 'geojson', data: EMPTY },
        outline: { type: 'geojson', data: EMPTY },
        // Without simplifying, so that a small circle stays round.
        circle: { type: 'geojson', data: EMPTY, tolerance: 0 },
        events: { type: 'geojson', data: EMPTY },
      },
      layers: [
        { id: 'sea', type: 'background', paint: { 'background-color': '#dbe4e6' } },
        { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#f1eee4' } },
        { id: 'territories', type: 'fill', source: 'borders', paint: { 'fill-color': ['get', 'color'] } },
        { id: 'beliefs', type: 'fill', source: 'beliefs', filter: ['!', ['has', 'pattern']], paint: { 'fill-color': ['get', 'color'] } },
        {
          id: 'mixed-beliefs',
          type: 'fill',
          source: 'beliefs',
          filter: ['has', 'pattern'],
          paint: { 'fill-pattern': ['image', ['get', 'pattern']] },
        },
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
          id: 'satellites',
          type: 'line',
          source: 'borders',
          filter: ['==', ['get', 'name'], ''],
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': '#2b2f33',
            'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.2, 6, 2.5],
            'line-dasharray': [2.5, 1.5],
          },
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
          id: 'circle',
          type: 'line',
          source: 'circle',
          layout: { 'line-join': 'round' },
          paint: { 'line-color': '#2b2f33', 'line-width': 2 },
        },
        {
          id: 'claim-names',
          type: 'symbol',
          source: 'claimLabels',
          layout: {
            'text-field': ['get', 'name'],
            'text-font': [LABEL_FONT],
            'text-size': ['interpolate', ['linear'], ['zoom'], 1, 12, 6, 18],
            'text-max-width': 10,
            'text-padding': 4,
            'symbol-sort-key': ['-', 0, ['get', 'size']],
          },
          paint: { 'text-color': '#5d5f5c', 'text-halo-color': 'rgba(251, 250, 245, 0.9)', 'text-halo-width': 1.5 },
        },
        // Names of countries come later, so they get their room before those of occupied land.
        {
          id: 'occupied-names',
          type: 'symbol',
          source: 'occupiedLabels',
          filter: ['==', ['get', 'from'], ''],
          layout: {
            'text-field': ['get', 'name'],
            'text-font': [LABEL_FONT],
            'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 6, 17],
            'text-max-width': 8,
            'text-padding': 4,
            'symbol-sort-key': ['-', 0, ['get', 'size']],
          },
          paint: { 'text-color': '#2b2f33', 'text-halo-color': 'rgba(251, 250, 245, 0.9)', 'text-halo-width': 1.5 },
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
        {
          id: 'events',
          type: 'circle',
          source: 'events',
          layout: { 'circle-sort-key': ['get', 'fame'] },
          paint: {
            'circle-color': '#a3271b',
            'circle-radius': ['interpolate', ['linear'], ['get', 'fame'], 1, 3.5, 60, 7],
            'circle-stroke-color': '#fbfaf5',
            'circle-stroke-width': 1.5,
          },
        },
        {
          id: 'event-names',
          type: 'symbol',
          source: 'events',
          filter: ['get', 'named'],
          layout: {
            'text-field': ['get', 'title'],
            'text-font': [LABEL_FONT],
            'text-size': 13,
            'text-max-width': 9,
            'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
            'text-radial-offset': 0.7,
            'text-justify': 'auto',
            'symbol-sort-key': ['-', 0, ['get', 'fame']],
          },
          paint: { 'text-color': '#7c1c12', 'text-halo-color': 'rgba(251, 250, 245, 0.95)', 'text-halo-width': 1.6 },
        },
      ],
    },
  })
  /** The events on the map, which their marks refer to by position. */
  let events: WarEvent[] = []
  const eventAt = ({ x, y }: maplibregl.Point) => {
    const near: [maplibregl.PointLike, maplibregl.PointLike] = [[x - 6, y - 6], [x + 6, y + 6]]
    // The best known one is drawn on top, and comes first here too.
    const mark = map.getLayer('events') && map.queryRenderedFeatures(near, { layers: ['events'] })[0]
    return mark && events[mark.properties.index]
  }
  map.touchZoomRotate.disableRotation()
  map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: CREDIT }), 'top-right')
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')

  // Small territories have no room for a name, so pointing at one shows it.
  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 })
  let noteAbout: ((index: number) => string | undefined) | undefined
  const showName = (event: maplibregl.MapMouseEvent) => {
    const happened = eventAt(event.point)
    map.getCanvas().style.cursor = happened ? 'pointer' : ''
    if (happened) return popup.setLngLat(event.lngLat).setText(happened.title).addTo(map)
    const under = map.queryRenderedFeatures(event.point, { layers: ['territories', 'disputes', 'occupied', 'claims'] })
    const { name, whole, index } = under.find(({ layer }) => layer.id === 'territories')?.properties ?? {}
    const note = index === undefined ? undefined : noteAbout?.(index)
    const territory = name === whole ? name : `${name} (${whole})`
    const dispute = under.find(({ layer }) => layer.id === 'disputes')?.properties.name
    const occupation = under.find(({ layer }) => layer.id === 'occupied')?.properties as Occupied['features'][0]['properties'] | undefined
    const holder = occupation ? `${occupation.name}, ${statusOf(occupation)}` : territory
    const claimed = under.filter(({ layer }) => layer.id === 'claims').map(({ properties }) => properties)
    const claim = claimed.length > 0 && `${claimed[0].name}, claimed by ${listNames(claimed.map(({ claimedBy }) => claimedBy))}`
    const text = [holder, dispute && `${dispute}, disputed`, claim, note].filter(Boolean).join(' · ')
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
    const happened = eventAt(event.point)
    if (!pressed && happened) onEvent(happened)
    else if (!pressed) onClick(toPlace(event))
    pressed = false
  })
  map.on('mouseout', () => popup.remove())

  await map.once('load')
  map.addImage('stripes', stripes([43, 47, 51, 150], 3, true), { pixelRatio: 2 })
  map.addImage('light-stripes', stripes([251, 250, 245, 190], 4, false), { pixelRatio: 2 })
  map.addLayer(
    { id: 'occupied', type: 'fill', source: 'occupied', paint: { 'fill-pattern': 'light-stripes' } },
    'borders',
  )
  map.addLayer(
    {
      id: 'occupied-borders',
      type: 'line',
      source: 'occupied',
      layout: { 'line-join': 'round' },
      paint: { 'line-color': '#fbfaf5', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.8, 6, 2] },
    },
    'borders',
  )
  map.addLayer(
    { id: 'disputes', type: 'fill', source: 'disputes', paint: { 'fill-pattern': 'stripes' } },
    'borders',
  )
  map.addImage('dots', dots([43, 47, 51, 120]), { pixelRatio: 2 })
  map.addLayer({ id: 'claims', type: 'fill', source: 'claims', paint: { 'fill-pattern': 'dots' } }, 'borders')
  map.addLayer(
    {
      id: 'claim-borders',
      type: 'line',
      source: 'claims',
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': '#5d5f5c',
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.8, 6, 2],
        'line-dasharray': [3, 2],
      },
    },
    'highlight',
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

  const isOneOf = (names: string[], property: 'name' | 'whole' | 'holder' | 'claimedBy'): maplibregl.ExpressionSpecification =>
    ['in', ['get', property], ['literal', names]]

  let coloring: Coloring = 'borders'
  let hasStates = true
  let faded: { names?: string[]; fills: number; labels: number; claimants: string[] } = { fills: 1, labels: 1, claimants: [] }

  /** Fades every state that is not in the list, or none without a list. */
  function fade(names: string[] | undefined, fills: number, labels: number, claimants: string[] = []) {
    faded = { names, fills, labels, claimants }
    paint()
  }

  function paint() {
    const { names, fills, labels, claimants } = faded
    const others = (opacity: number, by: 'name' | 'holder' = 'name'): maplibregl.ExpressionSpecification | number =>
      names ? ['case', ['any', isOneOf(names, by), isOneOf(names, 'whole')], 1, opacity] : 1
    // The picture of the population shows through the states, which still take the pointer.
    map.setPaintProperty('territories', 'fill-opacity', coloring === 'population' ? 0 : others(fills))
    map.setPaintProperty('territories', 'fill-color', coloring === 'religions' ? NO_DATA : ['get', 'color'])
    map.setPaintProperty('borders', 'line-color', coloring === 'population' ? 'rgba(43, 47, 51, 0.45)' : '#fbfaf5')
    for (const layer of ['beliefs', 'mixed-beliefs']) map.setPaintProperty(layer, 'fill-opacity', others(fills))
    map.setPaintProperty('names', 'text-opacity', others(labels))
    const claimed: maplibregl.ExpressionSpecification | number = names ? ['case', isOneOf(claimants, 'claimedBy'), 1, fills / 2] : 1
    map.setPaintProperty('claims', 'fill-opacity', claimed)
    map.setPaintProperty('claim-borders', 'line-opacity', claimed)
    map.setPaintProperty('claim-names', 'text-opacity', names && !claimants.length ? labels : 1)
    map.setPaintProperty('occupied', 'fill-opacity', others(fills, 'holder'))
    map.setPaintProperty('occupied-names', 'text-opacity', others(labels, 'holder'))
  }

  let shown: Snapshot['borders'] = EMPTY

  function show(layers: string[], when: boolean) {
    for (const layer of layers) if (map.getLayer(layer)) map.setLayoutProperty(layer, 'visibility', when ? 'visible' : 'none')
  }
  /** Only the population makes sense without the states. A selected state keeps its outline. */
  const updateStates = () => show(['borders', 'names'], hasStates || coloring !== 'population')

  return {
    ground,
    view: () => map.getBounds().toArray().flat() as Box,
    isLand: (place) => isOnLand(ground, place),
    occupy(occupied) {
      source('occupied').setData(occupied)
      source('occupiedLabels').setData(occupiedLabels(occupied))
    },
    draw({ borders, labels, empires }, year) {
      popup.remove()
      shown = borders
      for (const layer of ['disputes', 'occupied', 'occupied-borders', 'occupied-names', 'claims', 'claim-borders'])
        map.setFilter(layer, ['all', ['<=', ['get', 'from'], year], ['>=', ['get', 'to'], year]])
      source('claimLabels').setData({ type: 'FeatureCollection', features: claimLabels(claims, year) })
      source('borders').setData(borders)
      source('labels').setData(labels)
      source('empires').setData(empires)
    },
    mark(place) {
      kept = place
      if (place) marker.setLngLat(place).addTo(map)
      else marker.remove()
    },
    highlight(names, place, satellites = [], claimants = []) {
      kept = place
      fade(names && [...names, ...satellites], 0.3, 0.55, claimants)
      map.setFilter('satellites', isOneOf(satellites, 'name'))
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
    circle(place, reach = 0) {
      source('circle').setData(place ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: circleAround(place, reach) } } : EMPTY)
    },
    spotlight(names) {
      fade(names, 0.15, 0.35)
    },
    events(list = []) {
      events = list
      const least = list.map(({ fame }) => fame).sort((a, b) => b - a)[MOST_NAMED - 1] ?? 0
      source('events').setData({
        type: 'FeatureCollection',
        features: list.flatMap(({ title, place, fame }, index) =>
          place ? [{ type: 'Feature' as const, properties: { title, fame, index, named: fame >= least }, geometry: { type: 'Point' as const, coordinates: place } }] : [],
        ),
      })
    },
    colorBy(next, noteOf) {
      coloring = next
      noteAbout = noteOf
      show(LAND_MARKS, next === 'borders')
      show(['heat'], next === 'population')
      show(['beliefs', 'mixed-beliefs'], next === 'religions')
      updateStates()
      paint()
    },
    showStates(visible) {
      hasStates = visible
      updateStates()
    },
    heat(image) {
      if (!map.getSource('heat')) {
        map.addSource('heat', { type: 'image', coordinates: [[-180, NORTH], [180, NORTH], [180, SOUTH], [-180, SOUTH]] })
        map.addLayer({ id: 'heat', type: 'raster', source: 'heat', paint: { 'raster-fade-duration': 0 } }, 'territories')
      }
      ;(map.getSource('heat') as maplibregl.ImageSource).updateImage({ image })
    },
    religions(squaresOf) {
      source('beliefs').setData({
        type: 'FeatureCollection',
        features: shown.features.flatMap(({ geometry, properties: { name, whole, index } }) => {
          const rows = squaresOf(index)
          if (!rows.length) return []
          const pattern = rows[0].length > 1 ? `mosaic ${rows.join(';')}` : undefined
          if (pattern && !map.hasImage(pattern)) map.addImage(pattern, mosaic(rows), { pixelRatio: 2 })
          return [{ type: 'Feature' as const, geometry, properties: { name, whole, color: rows[0][0], ...(pattern && { pattern }) } }]
        }),
      })
    },
    goTo(box) {
      // The panel may have just opened, so the map has to learn its new size first.
      map.resize()
      const { clientWidth, clientHeight } = map.getContainer()
      map.fitBounds(box, { padding: Math.min(clientWidth, clientHeight) / 6, maxZoom: 5 })
    },
  }
}
