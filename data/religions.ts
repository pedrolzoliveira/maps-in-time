/** Choices about the religions that Wikidata lists for states. */

/** Items that are not a religion, or only say that a state has none. */
export const NOT_RELIGIONS = new Set([
  'Q256', // Turkish
  'Q190209', // Kalmyks
  'Q920021', // prakṛti
  'Q859563', // secular state
  'Q216920', // secularism
  'Q7882536', // non-denominational
  'Q288928', // agnosticism
  'Q7066', // atheism, which is only listed next to state atheism
  'Q58721', // irreligion
  'Q172904', // syncretism
  'Q7311272', // religion in the United Provinces of the Río de la Plata
  'Q2657460', // history of Christianity in Ukraine
])

/** Items that mean the same here, by the item that they are shown as. */
export const SAME_RELIGION: Record<string, string> = {
  Q9592: 'Q1841', // Catholic Church
  Q597526: 'Q1841', // Latin Church
  Q35032: 'Q3333484', // Eastern Orthodox Church
  Q7970362: 'Q3333484', // Greek Orthodoxy
  Q7603670: 'Q5043', // state church of the Roman Empire
  Q3436989: 'Q5043', // Christianity in Anglo-Saxon England
  Q51644: 'Q5043', // Early Christianity
  Q515880: 'Q101849', // Dutch Reformed Church
  Q2075119: 'Q101849', // Nederduitse Gereformeerde Kerk
  Q82708: 'Q6423963', // Church of England
  Q1142277: 'Q3424392', // Hittite mythology
  Q201571: 'Q838267', // Slavic mythology
  Q20945640: 'Q163943', // Druze, as a people
  Q825754: 'Q9581', // Neo-Confucianism
  Q1195567: 'Q9581', // Korean Confucianism
  Q3489994: 'Q593427', // Korean Seon
  Q13048421: 'Q83922', // Visigothic arianism
}

/** Clearer names than the ones in Wikidata. */
export const RELIGION_NAMES: Record<string, string> = {
  Q29536: 'Pagan religions',
  Q9163: 'Belief in many gods',
  Q48362: 'Mahayana Buddhism',
  Q132265: 'Theravada Buddhism',
  Q434553: 'Religions of ancient Arabia',
  Q97253422: 'Religions of ancient Arabia',
  Q5959447: 'Ancient Iranian religion',
  Q684411: 'Ancient Armenian religion',
  Q805779: 'Baltic religion',
  Q810383: 'Basque religion',
  Q3424371: 'Dacian religion',
  Q478186: 'Etruscan religion',
  Q629040: 'Inca religion',
  Q3238302: 'Inca religion',
  Q12153518: 'Scythian religion',
  Q447131: 'Ancient Egyptian religion',
}

/**
 * Religions with branches. The general name is left out where one of its branches is listed.
 */
export const BRANCHES: Record<string, string[]> = {
  Q432: ['Q483654', 'Q9585', 'Q269785', 'Q3142686'], // Islam
  Q748: ['Q48362', 'Q132265', 'Q483889', 'Q593427', 'Q172175', 'Q319218', 'Q785447'], // Buddhism
  Q5043: ['Q1841', 'Q3333484', 'Q23540', 'Q75809', 'Q101849', 'Q6423963', 'Q683724', 'Q192173', 'Q60995', 'Q198998', 'Q894479', 'Q179829', 'Q1258552', 'Q242758', 'Q188814', 'Q181901', 'Q59778'], // Christianity
  Q3333484: ['Q192173', 'Q60995', 'Q242758', 'Q188814', 'Q181901', 'Q59778'], // Eastern Orthodoxy
  Q9585: ['Q269785'], // Shia Islam
  Q23540: ['Q75809', 'Q101849', 'Q6423963'], // Protestantism
}

/**
 * About when a religion began. Wikidata lists religions for a state's whole life, or for the people who live there today,
 * so this hides the Lutherans of the Holy Roman Empire before Luther.
 */
export const BEGAN: Record<string, number> = {
  Q5043: 33, Q1841: 33, Q3333484: 33, Q2711500: 451, Q168414: 431, Q83922: 318, Q49377: 451, Q842798: 33,
  Q683724: 301, Q192173: 330, Q198998: 42, Q179829: 330, Q2415313: 313, Q60995: 988, Q242758: 870, Q188814: 1219, Q181901: 1865,
  Q59778: 1833, Q894479: 1199, Q1258552: 400, Q64842: 1742, Q49376: 1596, Q1546359: 1596, Q950310: 1646, Q210540: 512, Q223710: 1666,
  Q23540: 1517, Q75809: 1517, Q101849: 1519, Q6423963: 1534, Q170111: 1517, Q921579: 1567, Q1413245: 1540, Q1379849: 1809, Q752470: 1918,
  Q194253: 1730, Q483978: 1901, Q35269: 1870,
  Q432: 610, Q483654: 632, Q9585: 632, Q269785: 874, Q9603: 800, Q32078: 1380, Q467692: 1250, Q137097: 1250, Q171764: 1889,
  Q3142686: 1830, Q12189752: 1760, Q163943: 1017, Q18670106: 1160,
  Q9316: 1469, Q2347558: 1582, Q131165: 240, Q319218: 1409, Q785447: 1110, Q483889: 650, Q593427: 372,
  Q470364: 1926, Q1369404: 1939, Q714127: 1880, Q6673892: 1799, Q1197248: 1868, Q864936: 1917,
}

/** Lists that Wikidata makes for a people of today, or that can't be right for the state on the map. */
export const WRONG_LISTS: Record<string, { why: string; religions?: string[] }> = {
  Magyars: { why: 'The list is about Hungarians of today. The state on the map is from before they became Christian.' },
  Frisians: { why: 'The list is about Frisians of today.' },
  'Sasanian Empire': { religions: ['Q432'], why: 'The empire fell to the first Muslim armies.' },
}
