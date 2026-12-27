import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import landUrl from 'world-atlas/land-50m.json?url'
import { unwrapLand } from './land.ts'
import type { Snapshot } from './territories.ts'

maplibregl.setWorkerUrl(workerUrl)

const EMPTY = { type: 'FeatureCollection' as const, features: [] }
const CREDIT =
  'Approximate borders from <a href="https://github.com/Seshat-Global-History-Databank/cliopatria">Cliopatria</a>, ' +
  '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified. ' +
  'Land from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.'

const LABEL_FONT = 'Alegreya Sans'

type Place = [number, number]

export interface WorldMap {
  draw(snapshot: Snapshot): void
  /** Marks a place, or removes the mark. */
  mark(place?: Place): void
}

export async function createMap(container: string, onPlace: (place: Place) => void): Promise<WorldMap> {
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
    const [territory] = map.queryRenderedFeatures(event.point, { layers: ['territories'] })
    if (territory) popup.setLngLat(event.lngLat).setText(territory.properties.name).addTo(map)
    else popup.remove()
  }
  map.on('mousemove', showName)
  map.on('click', ({ lngLat }) => {
    const { lng, lat } = lngLat.wrap()
    onPlace([lng, lat])
  })
  map.on('mouseout', () => popup.remove())

  await map.once('load')
  const source = (id: string) => map.getSource(id) as maplibregl.GeoJSONSource

  const dot = document.createElement('div')
  dot.className = 'place'
  const marker = new maplibregl.Marker({ element: dot })
  let marked: Place | undefined
  // Opening the panel makes the map smaller, which can push the marked place out of view.
  map.on('resize', () => {
    if (marked && !map.getBounds().contains(marked)) map.easeTo({ center: marked })
  })

  return {
    draw({ borders, labels }) {
      popup.remove()
      source('borders').setData(borders)
      source('labels').setData(labels)
    },
    mark(place) {
      marked = place
      if (place) marker.setLngLat(place).addTo(map)
      else marker.remove()
    },
  }
}
