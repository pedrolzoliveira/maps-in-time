/** Kinds of events in Wikidata that count as wars. Every kind of war below the first one counts too. */
export const WAR_KINDS = {
  war: 'Q198',
  others: ['Q350604', 'Q124734', 'Q467011'], // armed conflict, rebellion, invasion
}

/** Wars that Wikidata only calls something else, such as a revolution or a missile strike. Those kinds also have many events that were not wars. */
export const OTHER_WARS = [
  'Q689128', // Haitian Revolution
  'Q11264', // Cuban Revolution
  'Q134379167', // 2025 India–Pakistan conflict
  'Q134711136', // 2025 Cambodian–Thai border crisis
  'Q137671016', // 2026 United States intervention in Venezuela
  'Q138503695', // 2026 Iran war
  'Q138521081', // 2026 Lebanon war
]

/** Left out, because Wikidata has a wrong date for them. */
export const WRONG_DATES = [
  'Q3119132', // India–Pakistan wars and conflicts, which began in 1947 and not in 2026
]

/** Kinds of events that are listed and drawn as part of a war. */
export const EVENT_KINDS = [
  'Q178561', // battle
  'Q188055', // siege
  'Q1261499', // naval battle
  'Q645883', // military operation
  'Q831663', // military campaign
  'Q2001676', // offensive
  'Q467011', // invasion
  'Q1361229', // conquest
  'Q1384277', // military expedition
  'Q476807', // military raid
  'Q2380335', // airstrike
  'Q111034471', // missile strike
  'Q678146', // bombardment
  'Q4688003', // aerial bombing of a city
  'Q27653727', // naval bombing of a city
  'Q646740', // landing operation
  'Q680838', // ambush
  'Q997267', // skirmish
  'Q19841484', // sack
  'Q3199915', // massacre
  'Q41397', // genocide
  'Q45382', // coup d'état
  'Q217901', // capitulation
  'Q208383', // ceasefire
  'Q625298', // peace treaty
  'Q131569', // treaty
  'Q718893', // theater of war
  'Q842332', // war front
  'Q105370834', // war phase
]

/** Ends that replace those in Wikidata, which are confusing. */
export const ENDS: Record<string, [year: number, month: number, day: number]> = {
  Q189266: [1945, 5, 8], // Eastern Front. Wikidata also has 1955, when the Soviet Union formally ended the state of war.
}

/**
 * Wikidata has several items for one country, and often names the country of today, or its army, for an old battle.
 * The border data has other ones, so these say which states on the map are meant. The year decides between them.
 */
export const SAME_STATE: { ids: string[]; states: string[] }[] = [
  { ids: ['Q29', 'Q3399982', 'Q766543', 'Q21088788', 'Q600093', 'Q107723325'], states: ['Q29', 'Q80702', 'Q1709185', 'Q497777', 'Q1044536', 'Q178038', 'Q13474305'] }, // Spain
  { ids: ['Q142', 'Q58296'], states: ['Q70972', 'Q58296', 'Q219817', 'Q877619', 'Q71084', 'Q207162', 'Q58326', 'Q71092', 'Q70802', 'Q69829', 'Q200686'] }, // France, but not during the German occupation, when it had two governments
  { ids: ['Q58202'], states: ['Q207162'] }, // July Monarchy
  { ids: ['Q34'], states: ['Q2460755', 'Q3290518', 'Q215443', 'Q2267264', 'Q3300409', 'Q62589', 'Q34'] }, // Sweden
  { ids: ['Q1747689'], states: ['Q201038', 'Q17167', 'Q2277'] }, // Ancient Rome
  { ids: ['Q794'], states: ['Q161205', 'Q189326', 'Q207991', 'Q794'] }, // Iran
  { ids: ['Q18234383'], states: ['Q161205'] }, // Safavid Iran
  { ids: ['Q63158027'], states: ['Q189326'] }, // Qajar Iran
  { ids: ['Q45', 'Q903779'], states: ['Q45670', 'Q167360', 'Q824489', 'Q45'] }, // Portugal
  { ids: ['Q159', 'Q193159'], states: ['Q186096', 'Q34266', 'Q159'] }, // Russia
  { ids: ['Q2184'], states: ['Q139319', 'Q15180'] }, // Soviet Russia
  { ids: ['Q936105'], states: ['Q212'] }, // Ukraine
  { ids: ['Q1477220'], states: ['Q1045'] }, // Somalia
  { ids: ['Q63135869'], states: ['Q180114'] }, // Ayyubid Sultanate
  { ids: ['Q3108185'], states: ['Q796'] }, // Iraq
  { ids: ['Q858', 'Q849180'], states: ['Q146885', 'Q858', 'Q131404661'] }, // Syria
  { ids: ['Q36', 'Q1649871', 'Q577867'], states: ['Q8890160', 'Q172107', 'Q207272', 'Q36'] }, // Poland
  { ids: ['Q35', 'Q28846511'], states: ['Q756617', 'Q62651', 'Q35'] }, // Denmark
  { ids: ['Q15864', 'Q29999'], states: ['Q55'] }, // Netherlands
  { ids: ['Q2196956'], states: ['Q20'] }, // Norway
  { ids: ['Q28', 'Q1470101', 'Q253094'], states: ['Q171150', 'Q16056854', 'Q16410', 'Q28'] }, // Hungary
  { ids: ['Q79'], states: ['Q127861', 'Q124943', 'Q3087763', 'Q170468', 'Q79'] }, // Egypt
  { ids: ['Q145', 'Q174193', 'Q161885'], states: ['Q161885', 'Q174193', 'Q145'] }, // Britain
  { ids: ['Q179876'], states: ['Q179876', 'Q330362'] }, // England
  { ids: ['Q20737645'], states: ['Q484195'] }, // Timurid Empire
  { ids: ['Q156020'], states: ['Q48189'] }, // Teutonic Order
  { ids: ['Q3382803'], states: ['Q4899891'] }, // Tunis
  { ids: ['Q17'], states: ['Q188712', 'Q17'] }, // Japan
  { ids: ['Q435583'], states: ['Q435583', 'Q39'] }, // Switzerland
  { ids: ['Q165154'], states: ['Q200229', 'Q2577303'] }, // Sardinia
  { ids: ['Q256961'], states: ['Q47261'] }, // Bavaria
  { ids: ['Q83958', 'Q13405524'], states: ['Q83958', 'Q237325'] }, // Macedonia
  { ids: ['Q102679'], states: ['Q156173'] }, // Numidia
  { ids: ['Q38'], states: ['Q172579', 'Q38'] }, // Italy
  { ids: ['Q183', 'Q128781'], states: ['Q43287', 'Q7318', 'Q183'] }, // Germany
  { ids: ['Q40'], states: ['Q131964', 'Q28513', 'Q518101', 'Q187830'] }, // Austria
  { ids: ['Q38872', 'Q27306'], states: ['Q157367', 'Q27306'] }, // Prussia
  { ids: ['Q155'], states: ['Q217230', 'Q155'] }, // Brazil
  { ids: ['Q43'], states: ['Q12560', 'Q43'] }, // Turkey
  { ids: ['Q2594990'], states: ['Q664'] }, // New Zealand
  { ids: ['Q148'], states: ['Q13426199', 'Q148'] }, // China
  { ids: ['Q865'], states: ['Q13426199', 'Q865'] }, // Taiwan, whose government had all of China until 1949
  { ids: ['Q58967'], states: ['Q801'] }, // Israel
  { ids: ['Q9212'], states: ['Q30'] }, // United States
  { ids: ['Q1125021'], states: ['Q81931'] }, // Confederate States
]

/**
 * The states on the map that were at war, by the year they entered it, for wars where the battles in Wikidata give a
 * wrong picture. They count to the end of the war. A state that was occupied or in exile counts too.
 */
export const AT_WAR: Record<string, { source: string; from: Record<number, string[]> }> = {
  // World War I
  Q361: {
    source: 'https://en.wikipedia.org/wiki/Declarations_of_war_during_World_War_I',
    from: {
      1914: [
        'Austria-Hungary', 'Kingdom of Serbia', 'German Empire', 'German Africa', 'Russian Empire', 'Russian Republic',
        'French Third Republic', 'French Africa', 'French Indochina', 'Kingdom of Belgium', 'Belgian Congo', 'Luxembourg',
        'United Kingdom', 'British Empire', 'British Colonial Empire', 'British Africa', 'British Gold Coast', 'British Raj',
        'Commonwealth of Australia', 'Kingdom of Montenegro', 'Empire of Japan', 'Ottoman Empire',
      ],
      1915: ['Kingdom of Italy', 'Italian Africa', 'Kingdom of Bulgaria'],
      1916: ['Portuguese Republic', 'Kingdom of Romania', 'Kingdom of Hejaz'],
      1917: [
        'United States of America', 'Republic of Panama', 'Republic of Cuba', 'Kingdom of Greece', 'Rattanakosin Kingdom',
        'Republic of Liberia', 'Brazilian Republic',
      ],
      1918: ['Guatemala', 'Republic of Nicaragua', 'Republic of Costa Rica', 'Honduras'],
    },
  },
  // World War II
  Q362: {
    source: 'https://en.wikipedia.org/wiki/Declarations_of_war_during_World_War_II',
    from: {
      1939: [
        'Nazi Germany', 'Second Polish Republic', 'Free City of Danzig', 'United Kingdom', 'British Empire',
        'British Colonial Empire', 'British Africa', 'British Gold Coast', 'British Raj', 'Commonwealth of Australia',
        'South Africa', 'Canada', 'Kingdom of Nepal', 'Bahrain', 'Sultanate of Muscat and Oman', 'Emirate of Kuwait',
        'French Third Republic', 'French Fourth Republic', 'French Africa', 'French Indochina',
        'French Mandate for Syria and Lebanon', 'Union of Soviet Socialist Republics', 'Republic of Finland',
        'Empire of Japan', 'Republic of China', 'Communist Party of China',
      ],
      1940: [
        'Denmark', 'Kingdom of Norway', 'Kingdom of Belgium', 'Belgian Congo', 'Luxembourg', 'Netherlands',
        'Netherlands Antilles', 'Dutch East Indies', 'Kingdom of Italy', 'Italian Africa', 'Kingdom of Greece',
        'Kingdom of Egypt', 'Vichy France', 'Free French',
      ],
      1941: [
        'Kingdom of Yugoslavia', 'Yugoslav Partisans', 'Independent State of Croatia', 'Kingdom of Bulgaria',
        'Kingdom of Romania', 'Kingdom of Hungary', 'Kingdom of Iraq', 'Pahlavi Dynasty', 'United States of America',
        'Kingdom of Thailand', 'Republic of Panama', 'Republic of Costa Rica', 'Dominican Republic', 'Republic of El Salvador',
        'Republic of Haiti', 'Honduras', 'Republic of Nicaragua', 'Republic of Cuba', 'Guatemala',
      ],
      1942: ['Mexico', 'Unitary State of Brazil', 'Ethiopia'],
      1943: ['Bolivia', 'Republic of Colombia'],
      1944: ['Republic of Liberia', 'Albania'],
      1945: [
        'Republic of Ecuador', 'Paraguay', 'Republic of Peru', 'Venezuela', 'Oriental Republic of Uruguay', 'Republic of Turkey',
        'Lebanon', 'Kingdom of Saudi Arabia', 'Argentine Republic', 'Republic of Chile', "Mongolian People's Republic",
        'Czechoslovakia', 'Republic of Poland',
      ],
    },
  },
}
