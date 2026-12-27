/** The colors of the religion map. Every religion belongs to one of these groups. */
export type Group = 'christian' | 'muslim' | 'buddhist' | 'hindu' | 'jewish' | 'chinese' | 'traditional' | 'other' | 'none'

export interface Religion {
  name: string
  group: Group
  /** How sources write it. Tried in the order of the list, and what one pattern has read is hidden from the next. */
  pattern: RegExp
  /** About when it began. Sources often list the religions of a state's whole life, so it is hidden before that year. */
  from?: number
  /** The broader religion that this is a branch of, which is left out where a branch is listed. */
  branchOf?: string
}

const religion = (group: Group, name: string, pattern: RegExp, from?: number, branchOf?: string): Religion => ({
  name, group, pattern, ...(from !== undefined && { from }), ...(branchOf && { branchOf }),
})

/** Specific names come before general ones. */
export const RELIGIONS: Religion[] = [
  // Names that contain the name of another religion.
  religion('jewish', 'Judaism', /hellenistic judaism|judaism|jewish|\bjews\b|\bjudaic/i),
  religion('jewish', 'Ancient Israelite religion', /yahwism|israelite religion/i),
  religion('other', 'Druze', /druze|druzism/i, 1017),
  religion('other', 'Yazidism', /yazid/i, 1160),
  religion('other', 'Bahá’í Faith', /bah[aá]['’]?[ií]/i, 1863),
  religion('other', 'Din-i Ilahi', /d[iī]n-[ie] il[aā]hi/i, 1582),
  religion('other', 'Caodaism', /cao ?dai|caodaism/i, 1926),
  religion('other', 'Rastafari', /rastafari/i, 1930),
  religion('other', 'Manichaeism', /manich/i, 240),
  religion('other', 'Mandaeism', /mandae/i),
  religion('other', 'Zoroastrianism', /zoroastr|mazda(yasn|ism)|zurvan/i),
  religion('other', 'Jainism', /jain/i),
  religion('other', 'Sikhism', /sikh/i, 1469),
  religion('traditional', 'Shinto', /shint[oō]|shinbutsu/i),
  religion('traditional', 'Bon', /\bb[oö]n\b/i),
  religion('traditional', 'Mithraism', /mithra/i),
  religion('christian', 'Arian Christianity', /\barian(ism)?\b/i, 318, 'Christianity'),
  religion('christian', 'Armenian Apostolic Church', /armenian (apostolic|orthodox|church)/i, 301, 'Christianity'),
  religion('christian', 'Georgian Orthodox Church', /georgian orthodox/i, 330, 'Eastern Orthodoxy'),
  religion('christian', 'Coptic Orthodox Church', /coptic|\bcopts\b/i, 42, 'Christianity'),
  religion('christian', 'Ethiopian Orthodox Church', /ethiopian orthodox|orthodox tewahedo/i, 330, 'Christianity'),
  religion('christian', 'Church of the East', /nestorian|church of the east|east syriac/i, 431, 'Christianity'),
  religion('christian', 'Oriental Orthodoxy', /oriental orthodox|miaphysit|monophysit|syriac orthodox|jacobite/i, 451, 'Christianity'),
  religion('christian', 'Bosnian Church', /bosnian church/i, 1199, 'Christianity'),
  religion('christian', 'Russian Orthodox Church', /russian orthodox/i, 988, 'Eastern Orthodoxy'),
  religion('christian', 'Eastern Catholic Churches', /(greek|eastern|byzantine|ukrainian|ruthenian|armenian)( rite)?[- ]catholic|uniate/i, 1596, 'Christianity'),
  religion('christian', 'Eastern Orthodoxy', /orthodox(y| church| christian)?|church of greece/i, 33, 'Christianity'),
  religion('christian', 'Anglicanism', /anglican|church of (england|ireland)|episcopal/i, 1534, 'Protestantism'),
  religion('christian', 'Lutheranism', /luther/i, 1517, 'Protestantism'),
  religion('christian', 'Reformed Christianity', /calvin|dutch reformed|reformed( church| christian| protestant)?|presbyterian|church of scotland|huguenot|gereformeerd/i, 1519, 'Protestantism'),
  religion('christian', 'Protestantism', /protestant|evangelical|pentecostal|methodis|baptist|puritan|hussit|church of (sweden|denmark|norway|iceland|finland)/i, 1517, 'Christianity'),
  religion('christian', 'Catholicism', /catholic|latin (church|christian)|gallican/i, 33, 'Christianity'),
  religion('christian', 'Christianity', /christian|christendom|church/i, 33),
  religion('muslim', 'Ibadi Islam', /ibadi|ibadhi|ib[aā][dḍ]/i, 700, 'Islam'),
  religion('muslim', 'Shia Islam', /shi['‘’ʿ]?[aiī]|twelver|isma['‘’ʿ]?[iī]l|zayd|qarmat|alaw/i, 632, 'Islam'),
  religion('muslim', 'Sunni Islam', /sunn|hanafi|maliki|shafi|ash['‘’ʿ]?ari|wahhab|salafi/i, 632, 'Islam'),
  religion('muslim', 'Ahmadiyya', /ahmadi/i, 1889, 'Islam'),
  religion('muslim', 'Alevism', /alevi|bekta[sş]hi/i, 1250, 'Islam'),
  religion('muslim', 'Islam', /islam|muslim|sufi|mahdi|naqshband|kharij/i, 610),
  religion('buddhist', 'Tibetan Buddhism', /tibetan buddh|lamais|gelug|vajray|kagyu/i, 650, 'Buddhism'),
  religion('buddhist', 'Theravada Buddhism', /therav[aā]d/i, undefined, 'Buddhism'),
  religion('buddhist', 'Mahayana Buddhism', /mah[aā]y[aā]n/i, undefined, 'Buddhism'),
  religion('buddhist', 'Buddhism', /buddh|h[oò]a h[aả]o/i, -480),
  religion('chinese', 'Taoism', /taois|daois/i),
  religion('chinese', 'Confucianism', /confuci/i),
  religion('chinese', 'Chinese folk religion', /chinese (folk|traditional|ancestral)|(folk|traditional) chinese|ancestor (worship|veneration)|heaven worship|worship of heaven|chinese religion|shendao/i),
  religion('traditional', 'Vedic religion', /vedic|vedism|brahmanis/i),
  religion('hindu', 'Hinduism', /hindu|shaiv|vaishnav|shakti|saiv|sanatan/i),
  religion('traditional', 'Tengrism', /tengr/i),
  religion('traditional', 'Ancient Roman religion', /roman (religion|polythe|pagan|imperial cult)|religion in ancient rome|imperial cult|gallo-roman/i),
  religion('traditional', 'Ancient Greek religion', /greek (religion|polythe|pagan)|hellenistic (religion|polythe)|hellenis[mt]|olympian|greco/i),
  religion('traditional', 'Ancient Egyptian religion', /egyptian (religion|polythe|mytho)|religion of ancient egypt|atenis/i),
  religion('traditional', 'Ancient Mesopotamian religion', /mesopotamian|babylonian|sumerian|assyrian|akkadian/i),
  religion('traditional', 'Canaanite religion', /canaanite|punic|phoenician/i),
  religion('traditional', 'Hittite religion', /hittite|hurrian|luwian/i),
  religion('traditional', 'Etruscan religion', /etruscan/i),
  religion('traditional', 'Ancient Iranian religion', /iranian (religion|mytho|polythe)|persian (religion|mytho|polythe)|scythian (religion|mytho)/i),
  religion('traditional', 'Religions of ancient Arabia', /pre-islamic arabia|arabian (polythe|mytho|pagan|religion)|south arabian/i),
  religion('traditional', 'Germanic paganism', /germanic (pagan|religion|heathen|polythe)|anglo-saxon pagan|norse (pagan|religion|mytho)|frankish pagan|\bheathen/i),
  religion('traditional', 'Slavic paganism', /slavic (pagan|religion|native|mytho|polythe)/i),
  religion('traditional', 'Celtic religion', /celtic (pagan|religion|polythe|mytho)|druid/i),
  religion('traditional', 'Baltic paganism', /(baltic|lithuanian|romuva)( finnic)? ?(pagan|religion|mytho|polythe)/i),
  religion('traditional', 'Maya religion', /mayan? (religion|mytho|polythe)/i),
  religion('traditional', 'Aztec religion', /aztec|mexica (religion|mytho)|mesoamerican/i),
  religion('traditional', 'Inca religion', /inca(n)? (religion|mytho)|religion in the inca|inti\b/i),
  religion('traditional', 'Traditional African religions', /african (traditional|religion|folk|indigenous)|traditional african|african\b.*relig|yoruba|\bvodun|\bvoodoo|serer|akan (relig|spirit)|odinan|kongo religion|waaqe/i),
  religion('traditional', 'Shamanism', /shaman|musok|\bmuism/i),
  religion('traditional', 'Animism', /animis/i),
  religion('traditional', 'Folk and local religions', /folk|local (belief|religio)|indigenous|native (american )?(religio|belief)|tribal|traditional (faith|belief|religio)|kejaw[eè]n|kajawen|sunda wiwitan|ryukyuan|longhouse|kirat/i),
  religion('traditional', 'Pagan and polytheistic religions', /pagan|polytheis|mytholog|\b(thracian|dacian|illyrian|armenian|phrygian|lydian|elamite|nabataean|berber|basque|nubian|kushite) religion/i),
  religion('none', 'State atheism', /state atheis/i, 1917),
  religion('none', 'No religion', /no religio|irreligio|non[- ]?religio|unaffiliated|atheis|agnostic|\bnone\b/i),
]

/** Lists that are about a people of today or otherwise can't be right for the state on the map. */
export const WRONG_LISTS: Record<string, string> = {
  Magyars: 'The list is about Hungarians of today. The state on the map is from before they became Christian.',
  Frisians: 'The list is about Frisians of today.',
}

/**
 * The articles of the states where Jews ruled or were many. Elsewhere they were a minority, which Wikipedia's lists often
 * don't say, so without this the map would give them as many squares as the religion of most people.
 */
export const JEWISH_STATES = [
  'Israel', 'Kingdom of Israel (united monarchy)', 'Kingdom of Israel (Samaria)', 'Kingdom of Judah', 'Hasmonean dynasty',
  'Herodian kingdom', 'Himyarite Kingdom', 'Adiabene', 'Khazars',
]

/** Religions of a state that the sources leave out, or only give for today. */
export interface Added {
  states: string[]
  from?: number
  to?: number
  /** The names, or the percentage of the people that each has. */
  religions: string[] | Record<string, number>
  /** The year that the percentages are about. */
  year?: number
  /** The Wikipedia article that says so. */
  page: string
}

/** Only the largest religions, and only for large states. Not in order of size. */
export const ADDED: Added[] = [
  // Countries of today, whose own article has no list or one without percentages.
  { states: ["People's Republic of China"], from: 1960, religions: { 'No religion': 52.1, 'Chinese folk religion': 21.9, Buddhism: 18.2, Christianity: 5.1, Islam: 1.8 }, year: 2021, page: 'Religion in China' },
  { states: ['Russian Federation'], religions: { 'Russian Orthodox Church': 62, 'No religion': 21, Islam: 9, Christianity: 3 }, year: 2024, page: 'Religion in Russia' },
  { states: ['Arab Republic of Egypt'], from: 1960, religions: { Islam: 95.2, Christianity: 4.8 }, year: 2020, page: 'Religion in Egypt' },
  { states: ['Republic of Turkey'], from: 1960, religions: { Islam: 95 }, year: 2025, page: 'Religion in Turkey' },
  { states: ['Federated Republic of Germany'], religions: { 'No religion': 48.1, Catholicism: 23, Protestantism: 20.8, Islam: 4.8, 'Eastern Orthodoxy': 1.5 }, year: 2025, page: 'Religion in Germany' },
  { states: ['French Fifth Republic'], from: 1960, religions: { Catholicism: 43, 'No religion': 37.5, Islam: 7, Protestantism: 4, 'Eastern Orthodoxy': 1, Judaism: 1, Buddhism: 1 }, year: 2025, page: 'Religion in France' },
  { states: ['Canada'], from: 1971, religions: { Christianity: 53.3, 'No religion': 34.6, Islam: 4.9, Hinduism: 2.3, Sikhism: 2.1 }, year: 2021, page: 'Religion in Canada' },
  { states: ['Kingdom of Sweden'], from: 1971, religions: { Lutheranism: 53.2, 'No religion': 37.9, Protestantism: 3.5, Islam: 2.1, 'Eastern Orthodoxy': 1.5, Catholicism: 1.2 }, year: 2021, page: 'Religion in Sweden' },
  { states: ['Republic of Colombia'], from: 1960, religions: { Catholicism: 63.6, Protestantism: 17.2, 'No religion': 16.2 }, year: 2023, page: 'Religion in Colombia' },
  { states: ['Honduras'], from: 1960, religions: { Protestantism: 55, Catholicism: 33.4, 'No religion': 10.1 }, year: 2023, page: 'Religion in Honduras' },
  { states: ['Oriental Republic of Uruguay'], from: 1960, religions: { Catholicism: 38, 'No religion': 38, Christianity: 10 }, year: 2018, page: 'Religion in Uruguay' },
  { states: ['Madagascar'], from: 1960, religions: { Christianity: 74.2, 'No religion': 22.3, Islam: 1.2 }, year: 2020, page: 'Religion in Madagascar' },
  { states: ['Japan'], from: 1960, religions: { Shinto: 48.6, Buddhism: 46.2, Christianity: 1.1 }, year: 2021, page: 'Religion in Japan' },
  { states: ['State of Israel'], from: 1960, religions: { Judaism: 73.6, Islam: 18.1, Christianity: 1.9, Druze: 1.6 }, year: 2022, page: 'Religion in Israel' },
  { states: ['Portugal'], religions: ['Catholicism'], page: 'Religion in Portugal' },
  { states: ['Second Republic of Austria'], religions: ['Catholicism'], page: 'Religion in Austria' },
  { states: ['Éire'], religions: ['Catholicism'], page: 'Religion in the Republic of Ireland' },

  // Earlier years of countries whose list is only about today.
  { states: ["People's Republic of China"], to: 1959, religions: ['Buddhism', 'Chinese folk religion', 'No religion'], page: 'Religion in China' },
  { states: ['Republic of Turkey'], to: 1959, religions: ['Islam'], page: 'Religion in Turkey' },
  { states: ['Republic of Colombia', 'Honduras', 'Oriental Republic of Uruguay'], to: 1959, religions: ['Catholicism'], page: 'Religion in Latin America' },
  { states: ['French Fifth Republic'], to: 1959, religions: ['Catholicism'], page: 'Religion in France' },
  { states: ['United States of America'], to: 1959, religions: ['Catholicism', 'Protestantism'], page: 'Religion in the United States' },
  { states: ['Canada'], to: 1970, religions: ['Catholicism', 'Protestantism'], page: 'Religion in Canada' },
  { states: ['Commonwealth of Australia'], to: 1959, religions: ['Anglicanism', 'Catholicism'], page: 'Religion in Australia' },
  { states: ['United Kingdom'], to: 1959, religions: ['Anglicanism', 'Catholicism', 'Reformed Christianity'], page: 'Religion in the United Kingdom' },
  { states: ['Kingdom of Spain'], to: 1959, religions: ['Catholicism'], page: 'Religion in Spain' },
  { states: ['Kingdom of Belgium'], to: 1959, religions: ['Catholicism'], page: 'Religion in Belgium' },
  { states: ['Netherlands'], to: 1959, religions: ['Catholicism', 'Reformed Christianity'], page: 'Religion in the Netherlands' },
  { states: ['Swiss Confederation'], from: 1530, to: 1959, religions: ['Catholicism', 'Reformed Christianity'], page: 'Religion in Switzerland' },
  { states: ['Denmark'], from: 1537, to: 1959, religions: ['Lutheranism'], page: 'Religion in Denmark' },
  { states: ['Kingdom of Norway'], from: 1537, to: 1959, religions: ['Lutheranism'], page: 'Religion in Norway' },
  { states: ['Kingdom of Sweden'], from: 1593, to: 1970, religions: ['Lutheranism'], page: 'Religion in Sweden' },
  { states: ['Kingdom of Sweden'], from: 1164, to: 1526, religions: ['Catholicism'], page: 'Religion in Sweden' },
  { states: ['Kingdom of Denmark'], from: 1104, to: 1525, religions: ['Catholicism'], page: 'Religion in Denmark' },
  { states: ['Republic of Italy'], to: 1959, religions: ['Catholicism'], page: 'Religion in Italy' },
  { states: ['Republic of Poland'], to: 1959, religions: ['Catholicism'], page: 'Religion in Poland' },
  { states: ['Brazilian Republic', 'Unitary State of Brazil'], to: 1959, religions: ['Catholicism'], page: 'Religion in Brazil' },
  { states: ['Republic of Peru', 'Republic of Chile', 'Venezuela', 'Bolivia'], to: 1959, religions: ['Catholicism'], page: 'Religion in Latin America' },
  { states: ['Ethiopia', 'Ethiopian Empire'], from: 1300, to: 1959, religions: ['Ethiopian Orthodox Church', 'Islam'], page: 'Religion in Ethiopia' },
  { states: ['Burma'], to: 1959, religions: ['Theravada Buddhism'], page: 'Religion in Myanmar' },

  // States of the past.
  // Atheism was the policy, but in the census of 1937 most people said that they believed.
  { states: ['Union of Soviet Socialist Republics'], religions: ['Eastern Orthodoxy', 'Islam', 'No religion'], page: 'Religion in the Soviet Union' },
  { states: ["Mongolian People's Republic"], religions: ['No religion', 'Tibetan Buddhism'], page: 'Religion in Mongolia' },
  { states: ["People's Socialist Republic of Albania"], religions: ['Catholicism', 'Eastern Orthodoxy', 'Islam', 'No religion'], page: 'Religion in Albania' },
  { states: ['Democratic Republic of Vietnam'], religions: ['Buddhism', 'Catholicism', 'Folk and local religions', 'No religion'], page: 'Religion in Vietnam' },
  { states: ['Cuban Nationalists'], religions: ['Catholicism'], page: 'Religion in Cuba' },
  { states: ['Roman Empire'], to: 312, religions: ['Ancient Roman religion'], page: 'Religion in ancient Rome' },
  { states: ['Roman Empire'], from: 313, religions: ['Ancient Roman religion', 'Christianity'], page: 'Religion in ancient Rome' },
  { states: ['Republic of China'], to: 1949, religions: ['Buddhism', 'Chinese folk religion', 'Taoism'], page: 'Religion in China' },
  { states: ['Northern Wei', 'Southern Qi'], religions: ['Buddhism', 'Taoism'], page: 'Religion in China' },
  { states: ['Heian Japan', 'Warring States Japan'], religions: ['Buddhism', 'Shinto'], page: 'Religion in Japan' },
  { states: ['British East India Company'], from: 1757, religions: ['Hinduism', 'Islam'], page: 'Religion in India' },
  { states: ['Nawab of Awadh'], religions: ['Hinduism', 'Islam'], page: 'Religion in India' },
  { states: ['British Africa', 'French Africa', 'German Africa'], from: 1880, religions: ['Christianity', 'Islam', 'Traditional African religions'], page: 'Religion in Africa' },
  { states: ['Qajar Dynasty', 'Pahlavi Dynasty'], religions: ['Shia Islam'], page: 'Religion in Iran' },
  { states: ['Muhammad Ali Dynasty'], religions: ['Coptic Orthodox Church', 'Sunni Islam'], page: 'Religion in Egypt' },
  { states: ['French Consulate'], religions: ['Catholicism'], page: 'Religion in France' },
  { states: ['Nazi Germany'], religions: ['Catholicism', 'Protestantism'], page: 'Religion in Nazi Germany' },
  { states: ['Federal Republic of Germany'], religions: ['Catholicism', 'Protestantism'], page: 'Religion in Germany' },
  { states: ['German Democratic Republic'], religions: ['No religion', 'Protestantism'], page: 'Religion in Germany' },
  { states: ['House of Jagiellon'], religions: ['Catholicism', 'Eastern Orthodoxy'], page: 'Religion in Poland' },
  { states: ['House of Habsburg'], religions: ['Catholicism'], page: 'House of Habsburg' },
  { states: ['Kingdom of Hungary'], from: 1100, to: 1525, religions: ['Catholicism'], page: 'Religion in Hungary' },
  { states: ['Tibet'], religions: ['Tibetan Buddhism'], page: 'Religion in Tibet' },
  { states: ['Kingdom of Yugoslavia'], religions: ['Catholicism', 'Eastern Orthodoxy', 'Islam'], page: 'Kingdom of Yugoslavia' },
]

/** Wikipedia's list for a country of today is about today, so it is not used for the years before this one. */
export const TODAY_FROM = 1960
