/** Which states in the data count as one empire, and when. Years are inclusive. */
export interface Empire {
  name: string
  /** The group in the border data's `memberOf` that lists its members, if there is one. */
  group?: string
  from?: number
  to?: number
  /** Its homeland has another name in the data, so the empire's own name there means its other lands. */
  scattered?: boolean
  /** Wikipedia page title, where no state in the data has the empire's name. */
  wiki?: string
}

/**
 * Groups of the border data that were one state. Where a state is in two of them, the first one counts.
 *
 * Left out are groups of rival states that only shared a region or a culture (such as the Taifas of Iberia and
 * China's Warring States), the Commonwealth of Nations, and the land Russia occupies.
 */
export const EMPIRES: Empire[] = [
  { name: 'Macedonian Empire', group: 'Macedonian Empire' },
  { name: 'Merovingian Empire', group: 'Merovingian Empire' },
  // The Treaty of Verdun divided it in 843, which the data shows from 850.
  { name: 'Carolingian Empire', group: 'Carolingian Empire', to: 849 },
  { name: 'Holy Roman Empire', group: 'Holy Roman Empire' },
  { name: 'Kingdom of England', group: 'Kingdom of England' },
  { name: 'Kingdom of France', group: 'Kingdom of France' },
  { name: 'Delhi Sultanate', group: 'Delhi Sultanate', wiki: 'Delhi Sultanate' },
  { name: 'Polish–Lithuanian Union', group: 'Polish-Lithuania Kingdom', wiki: 'Polish–Lithuanian union' },
  { name: 'Kingdom of Poland', group: 'Kingdom of Poland' },
  { name: 'Kingdom of Bohemia', group: 'Kingdom of Bohemia' },
  { name: 'Kalmar Union', group: 'Kalmar Union' },
  { name: 'Habsburg Monarchy', group: 'Habsburg Monarchy' },
  { name: 'Portuguese Empire', group: 'Portuguese Empire', scattered: true },
  { name: 'Spanish Empire', group: 'Spanish Empire', scattered: true },
  { name: 'Dutch Republic', group: 'Dutch Republic' },
  { name: 'Batavian Republic', group: 'Batavian Republic' },
  { name: 'Netherlands', group: 'Netherlands' },
  // Its end is often dated to the handover of Hong Kong in 1997.
  { name: 'British Empire', group: 'British Empire', to: 1997, scattered: true },
  { name: 'United Kingdom', group: 'British Empire', from: 1998 },
  { name: 'United Kingdom', group: 'Commonwealth of Nations' },
  { name: 'French First Republic', group: 'French First Republic' },
  { name: 'French Directory', group: 'French Directory' },
  { name: 'French Consulate', group: 'French Consulate' },
  { name: 'First French Empire', group: 'First French Empire' },
  { name: 'Bourbon Kingdom of France', group: 'Bourbon Kingdom of France' },
  { name: 'French Second Republic', group: 'French Second Republic' },
  { name: 'Second French Empire', group: 'Second French Empire' },
  { name: 'French Third Republic', group: 'French Third Republic' },
  { name: 'Vichy France', group: 'Vichy France' },
  { name: 'French Fourth Republic', group: 'French Fourth Republic' },
]

/** A state that belonged to an empire although the data doesn't say so. */
export interface Member {
  state: string
  empire: string
  from: number
  to: number
}

const member = (empire: string, state: string, from: number, to: number): Member => ({ empire, state, from, to })

/**
 * Colonies, protectorates and dominions that the data leaves without their empire. Land that was only occupied
 * in a war doesn't belong here, and neither do allies and satellite states.
 */
export const MEMBERS: Member[] = [
  // Dominions stay until the Statute of Westminster recognized their independence in 1931. The data already shows
  // Canada and South Africa as British until then, and New Zealand until 1947.
  member('British Empire', 'Commonwealth of Australia', 1901, 1931),
  member('British Empire', 'Irish Free State', 1922, 1931),
  member('British Empire', 'English Colonial Empire', 1709, 1779),
  member('British Empire', 'Colony of Natal', 1843, 1910),
  member('British Empire', 'Kashmir and Jammu', 1846, 1884),
  member('British Empire', 'Kingdom of Sarawak', 1888, 1946),
  member('British Empire', 'Swaziland', 1903, 1907),

  member('Kingdom of France', 'France Antarctique', 1555, 1567),
  member('Kingdom of France', 'First French colonial empire', 1763, 1791),
  member('French First Republic', 'Saint-Domingue', 1792, 1795),
  member('French Directory', 'Saint-Domingue', 1796, 1799),
  member('French Consulate', 'Saint-Domingue', 1800, 1802),
  member('French Consulate', 'French Louisiana', 1800, 1804),
  member('First French Empire', 'First French colonial empire', 1805, 1814),
  member('Bourbon Kingdom of France', 'French India', 1815, 1847),
  member('Second French Empire', 'New Caledonia', 1853, 1859),
  member('Vichy France', 'French Mandate for Syria and Lebanon', 1940, 1941),
  member('Vichy France', 'French Indochina', 1944, 1944),

  member('Dutch Republic', 'New Netherland', 1622, 1669),
  member('Batavian Republic', 'Napoleonic Batavia Republic', 1803, 1805),
  member('Batavian Republic', 'Dutch Gold Coast', 1796, 1810),
  member('Netherlands', 'Dutch Gold Coast', 1815, 1872),
  member('Netherlands', 'Netherlands Antilles', 1815, 2013),
  member('Netherlands', 'Aruba', 1986, 2024),
  member('Netherlands', 'Curaçao', 2010, 2024),
  member('Netherlands', 'Sint Maarten', 2010, 2024),

  member('Denmark-Norway', 'Danish Gold Coast', 1658, 1813),
  member('Denmark-Norway', 'Danish India', 1620, 1813),
  member('Denmark-Norway', 'Greenland', 1721, 1813),
  member('Denmark', 'Danish Gold Coast', 1814, 1850),
  member('Denmark', 'Danish India', 1814, 1845),
  member('Denmark', 'Greenland', 1814, 1940),
  member('Swedish Empire', 'New Sweden', 1638, 1655),

  member('German Empire', 'German Africa', 1884, 1918),
  member('Kingdom of Italy', 'Italian Africa', 1882, 1943),
  // Until 1908 the Congo belonged to King Leopold II himself, not to Belgium.
  member('Kingdom of Belgium', 'Belgian Congo', 1908, 1962),
  member('Ottoman Empire', 'Ottoman Tripolitania', 1840, 1911),
  member('Sultanate of Oman', 'Omani Slave Coast', 1814, 1855),
  member('Commonwealth of Australia', 'Territory of Papua and New Guinea', 1946, 1975),
]

/** Pairs of states whose names the data swaps for a few years. Iran got the name of Indonesia and the other way around. */
export const SWAPPED: { states: [string, string]; from: number; to: number }[] = [
  { states: ['Dutch East Indies', 'Qajar Dynasty'], from: 1895, to: 1897 },
]

/** Names the data gives to an empire's scattered lands. They read as a second empire, so the empire's name replaces them. */
export const LEFTOVERS = new Set([
  'British Colonial Empire',
  'British Empire',
  'English Colonial Empire',
  'First French colonial empire',
  'Portuguese Colonies',
])
