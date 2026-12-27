/** Where the estimates below come from. */
export const WORLD_SOURCE = {
  title: 'US Census Bureau',
  url: 'https://www.census.gov/data/tables/time-series/demo/international-programs/historical-est-worldpop.html',
}

/** The lowest and highest estimates of the world's population that the Census Bureau found, in millions. */
export const WORLD_ESTIMATES: [year: number, lowest: number, highest: number][] = [
  [-5000, 5, 20], [-4000, 7, 7], [-3000, 14, 14], [-2000, 27, 27], [-1000, 50, 50], [-500, 100, 100], [-400, 162, 162], [-200, 150, 231],
  [1, 170, 400], [200, 190, 256], [400, 190, 206], [500, 190, 206], [600, 200, 206], [700, 207, 210], [800, 220, 224], [900, 226, 240],
  [1000, 254, 345], [1100, 301, 320], [1200, 360, 450], [1250, 400, 416], [1300, 360, 432], [1340, 443, 443], [1400, 350, 374],
  [1500, 425, 540], [1600, 545, 579], [1650, 470, 545], [1700, 600, 679], [1750, 629, 961], [1800, 813, 1125], [1850, 1128, 1402],
  [1900, 1550, 1762], [1910, 1750, 1750], [1920, 1860, 1860], [1930, 2070, 2070], [1940, 2300, 2300], [1950, 2400, 2558],
]
