import { LOUISIANA, NORTH_OF_NEW_SPAIN, OREGON_COUNTRY, PATAGONIA, SOUTH_OF_RIO_NEGRO } from './claimed-areas.ts'
import type { Land, Source } from './control.ts'

/**
 * Land that a state claimed but did not hold, written by hand. Each claim says what it rested on and links to what
 * supports it, such as a treaty. That shows that the claim was made, not that it was right.
 *
 * Only the part that the claimant does not hold in the border data is drawn, so a claim shrinks as the state takes
 * the land and disappears once it holds all of it. Disputes that are still open are in `disputes.ts`.
 */
export interface ClaimedLand {
  name: string
  /** Who lived on or ran the land while others claimed it. */
  onTheGround: string
  sources: Source[]
  claims: Claim[]
}

export interface Claim {
  /** The claimant, for the reader. */
  claimedBy: string
  /** Names of the claimant in the border data, and of the empire it was part of. */
  states: string[]
  from: number
  /** The last year of the claim, or the year by which the border data gives the claimant all of the land. */
  to: number
  /** What the claim rested on and how it ended. */
  basis: string
  /** What supports it: treaties and other documents first, then studies. */
  sources: Source[]
  /** Countries that together cover the land, for the coasts and borders. */
  land: Land[]
  /** The part of those countries that was claimed, as an outline. */
  within: [longitude: number, latitude: number][]
  /** States in the border data whose land is left out, because this claim is not about them. */
  except?: string[]
}

const SPAIN = ['Spanish Empire']
const MEXICO = [
  'First Mexican Empire', 'Federated Republic of Mexico', 'Centralist Republic of Mexico', 'Second Federal Republic of Mexico',
]
const US = ['United States of America']
/** The Civil War was not about who had bought or won this land. */
const CONFEDERACY = ['Confederate States of America']
const ARGENTINA = ['Río de la Plata', 'Argentine Confederation', 'State of Buenos Aires', 'Argentine Republic']
const CHILE = ['Republic of Chile']

const US_TODAY: Land[] = [['United States of America', 'today']]
const US_AND_CANADA: Land[] = [...US_TODAY, ['Canada', 'today']]
const US_AND_MEXICO: Land[] = [...US_TODAY, ['Mexico', 'today']]
const ARGENTINA_TODAY: Land[] = [['Argentina', 'today']]
const CHILE_TODAY: Land[] = [['Chile', 'today']]

const TREATY_1819 = { title: 'Treaty between Spain and the United States, 1819', url: 'https://avalon.law.yale.edu/19th_century/sp1819.asp' }
const NOOTKA_1790 = { title: 'Nootka Sound Convention, 1790', url: 'https://en.wikisource.org/wiki/Nootka_Sound_Convention' }
const SAN_ILDEFONSO = { title: 'Treaty of San Ildefonso, 1800', url: 'https://avalon.law.yale.edu/19th_century/ildefens.asp' }
const CONVENTION_1818 = { title: 'Convention of 1818', url: 'https://avalon.law.yale.edu/19th_century/conv1818.asp' }
const OREGON_TREATY = { title: 'Oregon Treaty, 1846', url: 'https://avalon.law.yale.edu/19th_century/br-1846.asp' }
const OREGON_COUNTRY_WIKI = { title: 'Wikipedia: Oregon Country', url: 'https://en.wikipedia.org/wiki/Oregon_Country' }
const GUADALUPE_HIDALGO = { title: 'Treaty of Guadalupe Hidalgo, 1848', url: 'https://avalon.law.yale.edu/19th_century/guadhida.asp' }
const TREATY_1881 = {
  title: 'Wikipedia: Boundary Treaty of 1881',
  url: 'https://en.wikipedia.org/wiki/Boundary_Treaty_of_1881_between_Chile_and_Argentina',
}
const PATAGONIA_DISPUTE = {
  title: 'Wikipedia: East Patagonia dispute',
  url: 'https://en.wikipedia.org/wiki/East_Patagonia,_Tierra_del_Fuego_and_Strait_of_Magellan_Dispute',
}

export const CLAIMED_LANDS: ClaimedLand[] = [
  {
    name: 'Patagonia and the Pampas',
    onTheGround: 'Indigenous peoples such as the Mapuche and Tehuelche, until Argentina and Chile took the land in the late 1800s.',
    sources: [
      { title: 'EBSCO: Patagonia', url: 'https://www.ebsco.com/research-starters/geography-and-cartography/patagonia-region-argentina' },
      { title: 'Wikipedia: Conquest of the Desert', url: 'https://en.wikipedia.org/wiki/Conquest_of_the_Desert' },
    ],
    claims: [
      {
        claimedBy: 'Spain', states: SPAIN, from: 1776, to: 1810,
        basis: 'Royal decrees had given this land to Spanish governors since the 1500s. It is shown from 1776, when Spain created the Viceroyalty of the Río de la Plata. In 1790 Britain agreed not to settle the coasts south of those that Spain occupied.',
        sources: [NOOTKA_1790, PATAGONIA_DISPUTE],
        land: [...ARGENTINA_TODAY, ...CHILE_TODAY], within: PATAGONIA,
      },
      {
        claimedBy: 'Argentina', states: ARGENTINA, from: 1816, to: 1884,
        basis: 'It saw itself as the heir to the Spanish viceroyalty. A law of 1878 set up a government for the land from the Río Negro to Cape Horn, and a treaty with Chile divided it in 1881.',
        sources: [
          { title: 'Presidency of Argentina: the law of 1878', url: 'https://www.casarosada.gob.ar/international/latest-news/51097-national-patagonia-day' },
          TREATY_1881,
          PATAGONIA_DISPUTE,
        ],
        land: ARGENTINA_TODAY, within: PATAGONIA,
      },
      {
        claimedBy: 'Chile', states: CHILE, from: 1833, to: 1884,
        basis: 'Its constitution of 1833 says that Chile reaches from the Atacama Desert to Cape Horn, and from the Andes to the Pacific.',
        sources: [
          { title: 'Constitution of Chile, 1833 (in Spanish)', url: 'https://www.camara.cl/camara/doc/archivo_historico/c_1833.pdf' },
          TREATY_1881,
        ],
        land: CHILE_TODAY, within: PATAGONIA,
      },
      {
        claimedBy: 'Chile', states: CHILE, from: 1853, to: 1881,
        basis: 'A study by Miguel Luis Amunátegui argued in 1853 that Spain had made the land east of the Andes part of Chile too. Chile gave up most of it in the treaty of 1881 and kept the Strait of Magellan.',
        sources: [TREATY_1881, PATAGONIA_DISPUTE],
        land: ARGENTINA_TODAY, within: SOUTH_OF_RIO_NEGRO,
      },
    ],
  },
  {
    name: 'Louisiana',
    onTheGround: 'Mostly Native nations. Europeans held little more than New Orleans, St. Louis and a few posts. The border data gives St. Louis to Britain and then to the United States, but it flew the Spanish flag until March 1804.',
    sources: [
      { title: 'Oregon History Project', url: 'https://www.oregonhistoryproject.org/articles/historical-records/louisiana-purchase/pdf' },
      { title: 'Wikipedia: Louisiana Purchase', url: 'https://en.wikipedia.org/wiki/Louisiana_Purchase' },
      { title: 'Wikipedia: Three Flags Day', url: 'https://en.wikipedia.org/wiki/Three_Flags_Day' },
    ],
    claims: [
      {
        claimedBy: 'Spain', states: SPAIN, from: 1763, to: 1800,
        basis: 'France gave Spain its land west of the Mississippi in a treaty of November 1762. Spain agreed in 1800 to give it back. The western and northern limits were never settled, so later ones are drawn here.',
        sources: [
          { title: '64 Parishes: Treaty of Fontainebleau', url: 'https://64parishes.org/entry/the-treaty-of-fontainebleau' },
          SAN_ILDEFONSO,
        ],
        land: US_AND_CANADA, within: LOUISIANA,
      },
      {
        claimedBy: 'France', states: ['French Louisiana', 'First French colonial empire', 'First French Empire'], from: 1801, to: 1802,
        basis: 'Spain agreed in October 1800 to return Louisiana to France, with the extent it then had. France sold it to the United States in 1803.',
        sources: [SAN_ILDEFONSO, { title: 'Louisiana Purchase Treaty, 1803', url: 'https://avalon.law.yale.edu/19th_century/louis1.asp' }],
        land: US_AND_CANADA, within: LOUISIANA,
      },
      {
        claimedBy: 'the United States', states: US, from: 1803, to: 1890,
        basis: 'It bought Louisiana from France in 1803. What it bought was mainly the right, ahead of other powers, to get the land from the Native nations living there. The line with Spain was set in 1819.',
        sources: [
          { title: 'Louisiana Purchase Treaty, 1803', url: 'https://avalon.law.yale.edu/19th_century/louis1.asp' },
          TREATY_1819,
          { title: 'JSTOR Daily: what the purchase bought', url: 'https://daily.jstor.org/the-actual-louisiana-purchase-price' },
        ],
        land: US_TODAY, within: LOUISIANA, except: CONFEDERACY,
      },
    ],
  },
  {
    name: 'California and the Southwest',
    onTheGround: 'Mostly independent Native peoples, such as the Comanche, Apache and Navajo. Spanish and Mexican towns, forts and missions covered only part of it.',
    sources: [
      { title: 'Berkeley Review of Latin American Studies', url: 'https://clas.berkeley.edu/sites/default/files/publications/brlasfall2010-delay.pdf' },
      { title: 'Wikipedia: Alta California', url: 'https://en.wikipedia.org/wiki/Alta_California' },
    ],
    claims: [
      {
        claimedBy: 'Spain', states: SPAIN, from: 1769, to: 1821,
        basis: 'Spain had claimed the coast since the voyages of the 1500s. It is shown from 1769, when Spain founded San Diego. The treaty of 1819 drew the line with the United States that is used here.',
        sources: [
          TREATY_1819,
          { title: 'Hornbeck Collection: Spanish California', url: 'https://digitalcommons.csumb.edu/hornbeck_span' },
        ],
        land: US_AND_MEXICO, within: NORTH_OF_NEW_SPAIN,
      },
      {
        claimedBy: 'Mexico', states: MEXICO, from: 1822, to: 1847,
        basis: 'Independent Mexico took over the claims of Spain, and the United States confirmed the line of 1819 in 1828. Mexico did not recognize the independence of Texas in 1836. It gave up the land in 1848, after a war with the United States.',
        sources: [
          { title: 'Treaty of Limits, 1828', url: 'https://www.govinfo.gov/link/statute/8/374' },
          { title: 'Wikipedia: Mexican Texas', url: 'https://en.wikipedia.org/wiki/Mexican_Texas' },
          GUADALUPE_HIDALGO,
        ],
        land: US_AND_MEXICO, within: NORTH_OF_NEW_SPAIN,
      },
      {
        claimedBy: 'the United States', states: US, from: 1848, to: 1890,
        basis: 'Mexico gave up this land in the treaty that ended the war of 1846 to 1848. The southern strip was bought in 1854.',
        sources: [GUADALUPE_HIDALGO, { title: 'Wikipedia: Gadsden Purchase', url: 'https://en.wikipedia.org/wiki/Gadsden_Purchase' }],
        land: US_TODAY, within: NORTH_OF_NEW_SPAIN, except: CONFEDERACY,
      },
    ],
  },
  {
    name: 'Oregon Country',
    onTheGround: 'Independent Native peoples, who held most of the land until after 1846, and fur traders at a few posts.',
    sources: [OREGON_COUNTRY_WIKI],
    claims: [
      {
        claimedBy: 'Spain', states: SPAIN, from: 1775, to: 1819,
        basis: 'Spanish crews landed in 1775 and formally took possession of the coast. In 1819 Spain gave up everything north of 42° north. Its northern limit was never settled, so the later limit of the Oregon Country is drawn here.',
        sources: [{ title: 'HistoryLink: the landing of 1775', url: 'https://www.historylink.org/file/5688' }, NOOTKA_1790, TREATY_1819],
        land: US_AND_CANADA, within: OREGON_COUNTRY,
      },
      {
        claimedBy: 'Britain', states: ['British Colonial Empire', 'Kingdom of Great Britain', 'North West Company', 'British Empire'],
        from: 1818, to: 1846,
        basis: 'It pointed to the voyage of George Vancouver in 1792 and the journeys of David Thompson. In 1818 it agreed with the United States to leave the land open to both. The treaty of 1846 divided it at 49° north.',
        sources: [CONVENTION_1818, OREGON_TREATY, OREGON_COUNTRY_WIKI],
        land: US_AND_CANADA, within: OREGON_COUNTRY,
      },
      {
        claimedBy: 'the United States', states: US, from: 1818, to: 1846,
        basis: 'It pointed to Robert Gray, who entered the Columbia River in 1792, and to the expedition of Lewis and Clark. In 1818 it agreed with Britain to leave the land open to both. The treaty of 1846 divided it at 49° north.',
        sources: [CONVENTION_1818, OREGON_TREATY, OREGON_COUNTRY_WIKI],
        land: US_AND_CANADA, within: OREGON_COUNTRY,
      },
      {
        claimedBy: 'the United States', states: US, from: 1847, to: 1890,
        basis: 'Its treaty with Britain of 1846 gave it the land south of 49° north.',
        sources: [OREGON_TREATY],
        land: US_TODAY, within: OREGON_COUNTRY,
      },
    ],
  },
]
