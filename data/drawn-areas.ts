/**
 * Rough outlines, drawn by hand, of land that an army held and that no border data has. Lines go through or beside towns
 * that reports name, so they can be off by 10 km. Only the part inside the country counts, so an outline can run over a
 * border or into the sea. To draw one, use https://geojson.io and copy the coordinates.
 */
type Point = [longitude: number, latitude: number]

/** From the Zaporizhzhia region down the Dnipro to the sea, which was the front line from November 2022 on. */
const DNIPRO: Point[] = [
  [35.05, 47.55], [34.65, 47.57], [34.4, 47.53], [34.15, 47.47], [33.98, 47.35], [33.87, 47.2], [33.6, 47], [33.4, 46.81],
  [33.05, 46.74], [32.75, 46.66], [32.6, 46.61], [32.4, 46.56], [32.1, 46.53], [31.8, 46.57], [31.45, 46.57],
]
/** Around the south and east, over the sea and Russia, back to where the front line starts. */
const BEHIND: Point[] = [[31.4, 46], [33, 45.9], [34, 45.5], [36.5, 45.3], [38.5, 46.8], [40.5, 47.5], [40.5, 50.2]]

export const DRAWN_AREAS = {
  /** The front line at the end of 2023, after the fall of Bakhmut. It was much the same at the end of 2022. */
  'Ukraine, 2023': [
    [38.02, 50.1], [37.95, 49.75], [37.9, 49.45], [38, 49.25], [38.02, 49.05], [38.25, 48.92], [38.15, 48.82], [38.02, 48.72],
    [37.93, 48.58], [37.95, 48.45], [37.92, 48.36], [37.78, 48.25], [37.7, 48.14], [37.55, 48], [37.45, 47.9], [37.3, 47.74],
    [36.95, 47.72], [36.6, 47.65], [36.3, 47.56], [36, 47.48], [35.8, 47.42], [35.5, 47.45], [35.3, 47.48], ...DNIPRO, ...BEHIND,
  ],
  /** The end of 2024, after the fall of Avdiivka, Vuhledar and Selydove. */
  'Ukraine, 2024': [
    [37.8, 50.1], [37.78, 49.75], [37.7, 49.5], [37.8, 49.35], [37.95, 49.2], [37.97, 49.02], [38.2, 48.92], [38.12, 48.82], [38, 48.72],
    [37.85, 48.6], [37.85, 48.47], [37.8, 48.38], [37.6, 48.3], [37.4, 48.23], [37.15, 48.16], [37.1, 48.05], [37.05, 47.93],
    [36.93, 47.83], [36.75, 47.75], [36.5, 47.64], [36.3, 47.57], [36, 47.49], [35.8, 47.45], [35.5, 47.45], [35.3, 47.48],
    ...DNIPRO, ...BEHIND,
  ],
  /** The end of 2025, after the fall of Velyka Novosilka, Toretsk, Pokrovsk and Siversk. */
  'Ukraine, 2025': [
    [37.7, 50.1], [37.7, 49.75], [37.68, 49.5], [37.72, 49.3], [37.77, 49.15], [37.87, 49.02], [37.97, 48.92], [37.97, 48.84],
    [37.88, 48.72], [37.77, 48.6], [37.72, 48.47], [37.6, 48.4], [37.42, 48.42], [37.28, 48.38], [37.1, 48.33], [36.93, 48.2],
    [36.75, 48.08], [36.52, 47.98], [36.35, 47.88], [36.25, 47.73], [36.2, 47.63], [36.03, 47.54], [35.83, 47.47], [35.6, 47.5],
    [35.35, 47.54], ...DNIPRO, ...BEHIND,
  ],
  /** December 2026. Russia moved on toward Dobropillia and west of Huliaipole, and lost ground near Lyman. */
  'Ukraine, 2026': [
    [37.7, 50.1], [37.7, 49.75], [37.68, 49.5], [37.77, 49.33], [37.9, 49.2], [37.95, 49.05], [37.95, 48.93], [37.86, 48.87],
    [37.78, 48.74], [37.71, 48.62], [37.66, 48.5], [37.5, 48.47], [37.3, 48.46], [37.12, 48.41], [36.97, 48.27], [36.82, 48.1],
    [36.65, 47.97], [36.4, 47.87], [36.15, 47.76], [36.07, 47.64], [35.98, 47.53], [35.83, 47.47], [35.6, 47.5], [35.35, 47.54],
    ...DNIPRO, ...BEHIND,
  ],
  /** From Mount Hermon to the Yarmouk river, up to about 12 km past the line of 1974. */
  'Southwestern Syria, 2025': [
    [35.7, 33.3], [35.8, 33.43], [35.88, 33.4], [35.93, 33.28], [35.94, 33.1], [35.92, 32.95], [35.89, 32.82], [35.85, 32.7], [35.6, 32.65],
  ],
  /** From Naqoura on the coast to Khiam and Shebaa, up to about 10 km deep. */
  'Southern Lebanon, 2026': [
    [35, 33.0], [35.05, 33.17], [35.18, 33.17], [35.28, 33.15], [35.38, 33.17], [35.44, 33.21], [35.48, 33.29], [35.54, 33.29],
    [35.57, 33.34], [35.63, 33.38], [35.72, 33.38], [35.82, 33.37], [35.8, 33.2], [35.6, 32.95],
  ],
} satisfies Record<string, Point[]>
