import type { DRAWN_AREAS } from './drawn-areas.ts'

/**
 * Land that the border data paints as part of one country although another country's claim to it was still open:
 * wartime occupations, puppet states and the like, since 1900. Written by hand, because the border data does not
 * say which land was only occupied. The outline is the part of `land` that the occupier holds in the border data,
 * so it shows in the years the data gives, which can be a year or two off. The notes have the actual dates.
 */
export interface Occupation {
  name: string
  /** Whose land it was. */
  owner: string
  /** How it was held, when "occupied by" does not fit. */
  relation?: string
  /** The occupier, for the reader. */
  occupier: string
  /** Names of the occupier in the border data. */
  heldBy: string[]
  /** Runs of years, both ends included. */
  years: [from: number, to: number][]
  /** States in the border data, each in a year, that together cover the land before or after the occupation. */
  land: Land[]
  /** Land to leave out, such as what the occupier already had. */
  except?: Land[]
  /** Keeps only the part inside this box: west, south, east, north. */
  box?: [number, number, number, number]
  note: string
  sources: Source[]
}

/**
 * A state in the border data in a year, a country in Natural Earth "today", for borders the data never draws, or an
 * outline of `drawn-areas.ts`.
 */
export type Land = [state: string, year: number | 'today'] | [area: keyof typeof DRAWN_AREAS, year: 'drawn']

export interface Source {
  title: string
  url: string
}

const wiki = (title: string): Source => ({
  title: `Wikipedia: ${title}`,
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
})
const LIST = wiki('List of military occupations')

const UK = 'United Kingdom'
const US = 'United States'
const USSR = 'Soviet Union'
const BRITISH = ['British Empire', 'British Colonial Empire', 'British Africa', 'British Gold Coast']
const SOVIET = ['Union of Soviet Socialist Republics']
const AMERICAN = ['United States of America']
const GERMAN = ['Nazi Germany']

export const OCCUPATIONS: Occupation[] = [
  // Before World War I
  {
    name: 'Manchuria', owner: 'China', occupier: 'Russia', heldBy: ['Russian Empire'],
    years: [[1900, 1904]], land: [['Qing Dynasty', 1899]],
    note: 'Russian troops invaded in 1900, during the Boxer Rebellion.',
    sources: [wiki('Russian invasion of Manchuria')],
  },
  {
    name: 'Cuba', owner: 'Cuba', occupier: US, heldBy: AMERICAN,
    years: [[1900, 1904], [1908, 1910]], land: [['Republic of Cuba', 1905]],
    note: 'The United States governed Cuba after the war with Spain, until independence in 1902, and again from 1906 to 1909.',
    sources: [wiki('United States Military Government in Cuba'), wiki('Provisional Government of Cuba')],
  },
  {
    name: 'Haiti', owner: 'Haiti', occupier: US, heldBy: AMERICAN,
    years: [[1916, 1935]], land: [['Republic of Haiti', 1915]],
    note: 'Occupied from 1915 to 1934.',
    sources: [wiki('United States occupation of Haiti')],
  },
  {
    name: 'Dominican Republic', owner: 'Dominican Republic', occupier: US, heldBy: AMERICAN,
    years: [[1916, 1923]], land: [['Dominican Republic', 1915]],
    note: 'Occupied from 1916 to 1924.',
    sources: [wiki('United States occupation of the Dominican Republic (1916–1924)')],
  },

  // World War I and its aftermath
  {
    name: 'Belgium', owner: 'Belgium', occupier: 'Germany', heldBy: ['German Empire'],
    years: [[1915, 1918]], land: [['Kingdom of Belgium', 1914]],
    note: 'Germany occupied most of Belgium from 1914 to 1918, during World War I.',
    sources: [wiki('German occupation of Belgium during World War I')],
  },
  {
    name: 'Luxembourg', owner: 'Luxembourg', occupier: 'Germany', heldBy: ['German Empire'],
    years: [[1915, 1918]], land: [['Luxembourg', 1914]],
    note: 'Occupied from 1914 to 1918, during World War I. Its own government stayed in place.',
    sources: [wiki('German occupation of Luxembourg during World War I')],
  },
  {
    name: 'Northeastern France', owner: 'France', occupier: 'Germany', heldBy: ['German Empire'],
    years: [[1915, 1918]], land: [['French Third Republic', 1914]],
    note: 'Occupied from 1914 to 1918, during World War I.',
    sources: [wiki('German occupation of north-east France during World War I')],
  },
  {
    name: 'Western Russian Empire', owner: 'Russia, and the new states that followed it', occupier: 'Germany', heldBy: ['German Empire'],
    years: [[1915, 1919]], land: [['Russian Empire', 1914]],
    note: 'Germany took Poland and Lithuania in 1915, and moved on to the Baltic coast, Belarus and Ukraine in 1918. Its last troops left in 1919.',
    sources: [wiki('Ober Ost'), LIST],
  },
  {
    name: 'Southwestern Russian Empire', owner: 'Russia, and the new states that followed it', occupier: 'Austria-Hungary', heldBy: ['Austria-Hungary'],
    years: [[1918, 1918]], land: [['Russian Empire', 1914]],
    note: 'Austria-Hungary held the south of Russian Poland from 1915, and part of Ukraine in 1918. The border data only shows the part in Ukraine.',
    sources: [LIST],
  },
  {
    name: 'Galicia and Bukovina', owner: 'Austria-Hungary', occupier: 'Russia', heldBy: ['Russian Empire'],
    years: [[1915, 1916]], land: [['Austria-Hungary', 1914]],
    note: 'Russia took Eastern Galicia in 1914 and lost most of it in 1915.',
    sources: [wiki('Russian occupation of Eastern Galicia, 1914–15')],
  },
  {
    name: 'Serbia', owner: 'Serbia', occupier: 'Austria-Hungary', heldBy: ['Austria-Hungary'],
    years: [[1916, 1918]], land: [['Kingdom of Serbia', 1915]],
    note: 'Occupied from late 1915 to 1918, during World War I.',
    sources: [wiki('Austro-Hungarian occupation of Serbia')],
  },
  {
    name: 'Eastern Serbia and Macedonia', owner: 'Serbia', occupier: 'Bulgaria', heldBy: ['Kingdom of Bulgaria'],
    years: [[1916, 1918]], land: [['Kingdom of Serbia', 1915]],
    note: 'Occupied from late 1915 to 1918, during World War I.',
    sources: [wiki('Bulgarian occupation of Serbia (World War I)')],
  },
  {
    name: 'Eastern Macedonia', owner: 'Greece', occupier: 'Bulgaria', heldBy: ['Kingdom of Bulgaria'],
    years: [[1916, 1917]], land: [['Kingdom of Greece', 1915]],
    note: 'Bulgarian and German troops entered this part of Greece in 1916, during World War I.',
    sources: [wiki('Balkan Front (World War I)')],
  },
  {
    name: 'Montenegro', owner: 'Montenegro', occupier: 'Austria-Hungary', heldBy: ['Austria-Hungary'],
    years: [[1916, 1918]], land: [['Kingdom of Montenegro', 1915]],
    note: 'Occupied from 1916 to 1918, during World War I.',
    sources: [wiki('Austro-Hungarian occupation of Montenegro')],
  },
  {
    name: 'Albania', owner: 'Albania', occupier: 'Austria-Hungary', heldBy: ['Austria-Hungary'],
    years: [[1916, 1918]], land: [['Albania', 1915]],
    note: 'Austria-Hungary held the north and center from 1916 to 1918, during World War I.',
    sources: [wiki('Albania during World War I')],
  },
  {
    name: 'Albania', owner: 'Albania', occupier: 'Italy', heldBy: ['Kingdom of Italy'],
    years: [[1917, 1919], [1939, 1943]], land: [['Albania', 1915], ['Albania', 1938]],
    note: 'Italian troops were in Albania during and after World War I, until 1920. Italy invaded again in April 1939 and held it until 1943.',
    sources: [wiki('Albania during World War I'), wiki('Italian invasion of Albania')],
  },
  {
    name: 'Romania', owner: 'Romania', occupier: 'Central Powers', heldBy: ['Austria-Hungary', 'Kingdom of Bulgaria'],
    years: [[1917, 1918]], land: [['Kingdom of Romania', 1916]],
    note: 'German, Austro-Hungarian and Bulgarian troops held the south of Romania from December 1916 to 1918. The border data gives it to Austria-Hungary and Bulgaria.',
    sources: [wiki('Romanian campaign (1916)')],
  },
  {
    name: 'Northeastern Italy', owner: 'Italy', occupier: 'Austria-Hungary', heldBy: ['Austria-Hungary'],
    years: [[1918, 1918]], land: [['Kingdom of Italy', 1917]],
    note: 'Occupied from late 1917 to November 1918, during World War I.',
    sources: [LIST],
  },
  {
    name: 'Eastern Anatolia', owner: 'Ottoman Empire', occupier: 'Russia', heldBy: ['Russian Empire', 'Russian Republic'],
    years: [[1916, 1917]], land: [['Ottoman Empire', 1914]],
    note: 'Russian troops held this area from 1916 until early 1918, during World War I.',
    sources: [wiki('Occupation of Western Armenia')],
  },
  {
    name: 'Mesopotamia, Palestine and Syria', owner: 'Ottoman Empire', occupier: UK, heldBy: BRITISH,
    years: [[1915, 1920]], land: [['Ottoman Empire', 1914]], box: [32, 28, 50, 38.5],
    note: 'British troops landed near Basra in 1914 and took Jerusalem and Baghdad in 1917 and Damascus in 1918. League of Nations mandates replaced the military administration from 1920 on.',
    sources: [wiki('Mesopotamian campaign'), wiki('Occupied Enemy Territory Administration')],
  },
  {
    name: 'Istanbul', owner: 'Ottoman Empire', occupier: 'United Kingdom, France and Italy', heldBy: ['British Empire'],
    years: [[1919, 1923]], land: [['Republic of Turkey', 1924]],
    note: 'Allied troops were in Istanbul and along the straits from November 1918 to October 1923.',
    sources: [wiki('Occupation of Constantinople')],
  },
  {
    name: 'Smyrna and Eastern Thrace', owner: 'Ottoman Empire', occupier: 'Greece', heldBy: ['Kingdom of Greece'],
    years: [[1920, 1923]], land: [['Republic of Turkey', 1924]],
    note: 'Greek troops landed in Smyrna, now Izmir, in May 1919 and were driven out in September 1922.',
    sources: [wiki('Occupation of Smyrna')],
  },
  {
    name: 'Cilicia', owner: 'Ottoman Empire', occupier: 'France', heldBy: ['French Third Republic', 'French Mandate for Syria and Lebanon'],
    years: [[1919, 1921]], land: [['Republic of Turkey', 1924]],
    note: 'French troops fought the Turkish national movement here until an agreement in 1921.',
    sources: [wiki('Franco-Turkish War')],
  },
  {
    name: 'Persia', owner: 'Persia', occupier: UK, heldBy: BRITISH,
    years: [[1915, 1921]], land: [['Qajar Dynasty', 1912]],
    note: 'Persia was neutral in World War I, but British, Russian and Ottoman troops fought on its land. British troops stayed until 1921.',
    sources: [wiki('Persian campaign (World War I)')],
  },
  {
    name: 'Northern Persia', owner: 'Persia', occupier: 'Russia', heldBy: ['Russian Empire', 'Russian Republic'],
    years: [[1915, 1917]], land: [['Qajar Dynasty', 1912]],
    note: 'Persia was neutral in World War I, but British, Russian and Ottoman troops fought on its land.',
    sources: [wiki('Persian campaign (World War I)')],
  },
  {
    name: 'German colonies in Africa', owner: 'Germany', occupier: 'United Kingdom, France, Belgium and South Africa', heldBy: [...BRITISH, 'French Africa', 'Belgian Congo'],
    years: [[1915, 1919]], land: [['German Africa', 1914]],
    note: 'Allied troops took Togoland in 1914, South West Africa in 1915, Kamerun in 1916 and most of German East Africa by 1917. Germany gave up its colonies in the Treaty of Versailles in 1919.',
    sources: [wiki('Togoland campaign'), wiki('Kamerun campaign'), wiki('South West Africa campaign')],
  },
  {
    name: 'German New Guinea', owner: 'Germany', occupier: 'Australia', heldBy: ['British Colonial Empire'],
    years: [[1915, 1920]], land: [['German Empire', 1914]], box: [130, -12, 165, 3],
    note: 'Australian troops took it in 1914. It became a League of Nations mandate, which Australia ran from 1921. The border data groups it with the British colonies.',
    sources: [wiki('Australian occupation of German New Guinea')],
  },
  {
    name: 'Rhineland and Saar', owner: 'Germany', occupier: 'France', heldBy: ['French Third Republic'],
    years: [[1919, 1930]], land: [['Weimar Republic', 1935]],
    note: 'Allied troops were in the Rhineland from December 1918 to June 1930. The League of Nations governed the Saar until 1935.',
    sources: [wiki('Occupation of the Rhineland')],
  },
  {
    name: 'Rhineland', owner: 'Germany', occupier: UK, heldBy: ['British Empire'],
    years: [[1919, 1930]], land: [['Weimar Republic', 1935]],
    note: 'British troops were based in Cologne from December 1918, and left Germany in 1929.',
    sources: [wiki('Occupation of the Rhineland')],
  },
  {
    name: 'Northern Sakhalin', owner: 'Soviet Russia', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1920, 1925]], land: [['Union of Soviet Socialist Republics', 1926]], box: [141, 45, 146, 55],
    note: 'Japan occupied the north of the island from 1920 to 1925. It already ruled the south.',
    sources: [LIST],
  },
  {
    name: 'Tuva', owner: "Tuvan People's Republic", relation: 'dependent on', occupier: USSR, heldBy: SOVIET,
    years: [[1922, 1944]], land: [['Republic of Uryankhay', 1912]],
    note: 'Tuva was formally independent from 1921, but depended on the Soviet Union, which annexed it in 1944.',
    sources: [wiki("Tuvan People's Republic")],
  },

  // The years before World War II
  {
    name: 'Manchuria', owner: 'China', relation: 'a puppet state of', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1932, 1945]], land: [['Empire of Japan', 1935]], except: [['Empire of Japan', 1931]],
    note: 'Japan invaded in 1931 and set up the state of Manchukuo in 1932, which it controlled until 1945.',
    sources: [wiki('Manchukuo'), wiki('Japanese invasion of Manchuria')],
  },
  {
    name: 'Ethiopia', owner: 'Ethiopia', occupier: 'Italy', heldBy: ['Italian Africa'],
    years: [[1936, 1940]], land: [['Ethiopian Empire', 1935]],
    note: 'Italy invaded in 1935, declared Ethiopia part of its empire in 1936, and was driven out in 1941.',
    sources: [wiki('Second Italo-Ethiopian War')],
  },
  {
    name: 'Eastern China', owner: 'China', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1936, 1945]], land: [['Republic of China', 1935], ['Communist Party of China', 1935]],
    note: 'Full war broke out in July 1937 and lasted until Japan surrendered in 1945. Japan controlled the cities and railways more firmly than the countryside between them.',
    sources: [wiki('Second Sino-Japanese War')],
  },
  {
    name: 'Austria', owner: 'Austria', relation: 'annexed by', occupier: 'Germany', heldBy: GERMAN,
    years: [[1938, 1944]], land: [['Republic of Austria', 1937]],
    note: 'German troops entered in March 1938 and Germany annexed Austria. The Allies restored it as a separate country in 1945.',
    sources: [wiki('Anschluss')],
  },
  {
    name: 'Czech lands', owner: 'Czechoslovakia', occupier: 'Germany', heldBy: GERMAN,
    years: [[1938, 1944]], land: [['Czech Republic', 1992]],
    note: 'Germany took the Sudetenland in October 1938, after the Munich Agreement, and the rest in March 1939. It lost them in May 1945.',
    sources: [wiki('German occupation of Czechoslovakia')],
  },
  {
    name: 'Slovakia', owner: 'Slovakia', relation: 'a client state of', occupier: 'Germany', heldBy: GERMAN,
    years: [[1939, 1944]], land: [['Slovakia', 1992]],
    note: 'Slovakia declared independence in March 1939 under German pressure, and depended on Germany until 1945.',
    sources: [wiki('Slovak Republic (1939–1945)')],
  },
  {
    name: 'Carpathian Ruthenia', owner: 'Czechoslovakia', occupier: 'Hungary', heldBy: ['Kingdom of Hungary'],
    years: [[1939, 1943]], land: [['Ukraine', 1992]],
    note: 'Hungary invaded in March 1939, when Germany broke up Czechoslovakia.',
    sources: [wiki('Carpathian Ruthenia during World War II')],
  },

  // World War II in Europe
  {
    name: 'Poland', owner: 'Poland', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Second Polish Republic', 1939]],
    note: 'Germany and the Soviet Union invaded in September 1939 and divided Poland. Germany held all of it from 1941 and was driven out by early 1945.',
    sources: [wiki('Occupation of Poland (1939–1945)')],
  },
  {
    name: 'Eastern Poland', owner: 'Poland', occupier: USSR, heldBy: SOVIET,
    years: [[1940, 1941]], land: [['Second Polish Republic', 1939]],
    note: 'Germany and the Soviet Union invaded in September 1939 and divided Poland. The Soviet Union annexed the east. It got most of it back after the war, in an agreement with Poland.',
    sources: [wiki('Occupation of Poland (1939–1945)')],
  },
  {
    name: 'Denmark', owner: 'Denmark', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Denmark', 1939]],
    note: 'Occupied from April 1940 to May 1945.',
    sources: [wiki('German invasion of Denmark (1940)'), LIST],
  },
  {
    name: 'Norway', owner: 'Norway', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Kingdom of Norway', 1939]],
    note: 'Occupied from April 1940 to May 1945.',
    sources: [wiki('German occupation of Norway')],
  },
  {
    name: 'Netherlands', owner: 'Netherlands', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Netherlands', 1939]],
    note: 'Occupied from May 1940 to May 1945. The south was freed in 1944.',
    sources: [wiki('Netherlands in World War II')],
  },
  {
    name: 'Belgium', owner: 'Belgium', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Kingdom of Belgium', 1939]],
    note: 'Occupied from May 1940 until most of the country was freed in September 1944.',
    sources: [wiki('Battle of Belgium'), LIST],
  },
  {
    name: 'Luxembourg', owner: 'Luxembourg', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['Luxembourg', 1939]],
    note: 'Occupied from May 1940, and later annexed. Freed in 1944 and 1945.',
    sources: [wiki('German occupation of Luxembourg during World War II')],
  },
  {
    name: 'France', owner: 'France', occupier: 'Germany', heldBy: GERMAN,
    years: [[1940, 1944]], land: [['French Third Republic', 1939]], box: [-6, 41, 10, 52],
    note: 'Germany held the north and west from June 1940, and the rest from November 1942. France was mostly freed in 1944.',
    sources: [wiki('German military administration in occupied France during World War II')],
  },
  {
    name: 'Southeastern France and Corsica', owner: 'France', occupier: 'Italy', heldBy: ['Kingdom of Italy'],
    years: [[1943, 1943]], land: [['French Third Republic', 1939]], box: [-6, 41, 10, 52],
    note: 'Italy held a strip along the border from 1940, and a larger area from November 1942 to September 1943.',
    sources: [wiki('Italian occupation of France during World War II')],
  },
  {
    name: 'Iceland', owner: 'Iceland', occupier: UK, heldBy: ['British Empire'],
    years: [[1940, 1941]], land: [['Kingdom of Iceland', 1939]],
    note: 'British troops landed in May 1940, after Germany took Denmark, whose king was also king of Iceland. Iceland kept its own government.',
    sources: [wiki('Occupation of Iceland')],
  },
  {
    name: 'Iceland', owner: 'Iceland', occupier: US, heldBy: AMERICAN,
    years: [[1942, 1945]], land: [['Kingdom of Iceland', 1939]],
    note: 'The United States took over the defense of Iceland from Britain in July 1941, by agreement. Iceland kept its own government and became a republic in 1944.',
    sources: [wiki('Occupation of Iceland')],
  },
  {
    name: 'Greenland', owner: 'Denmark', relation: 'defended by', occupier: US, heldBy: AMERICAN,
    years: [[1941, 1945]], land: [['Greenland', 1940]],
    note: 'After Germany occupied Denmark, the United States took over the defense of Greenland in 1941 and built bases there. It stayed Danish.',
    sources: [wiki('Greenland in World War II')],
  },
  {
    name: 'Baltic states', owner: 'Estonia, Latvia and Lithuania', occupier: USSR, heldBy: SOVIET,
    years: [[1940, 1941], [1945, 1991]], land: [['Estonia', 1939], ['Republic of Latvia', 1939], ['Republic of Lithuania', 1939]],
    note: 'The Soviet Union annexed the three countries in 1940, lost them to Germany in 1941, and took them back in 1944. The United States and many others never recognized this. Russia rejects the word occupation.',
    sources: [wiki('Soviet occupation of the Baltic states (1940)'), wiki('Baltic states under Soviet rule (1944–1991)')],
  },
  {
    name: 'Baltic states', owner: 'Estonia, Latvia and Lithuania', occupier: 'Germany', heldBy: GERMAN,
    years: [[1942, 1944]], land: [['Estonia', 1939], ['Republic of Latvia', 1939], ['Republic of Lithuania', 1939]],
    note: 'Germany took the three countries from the Soviet Union in 1941 and lost most of them in 1944.',
    sources: [wiki('German occupation of Estonia during World War II'), wiki('German occupation of Latvia during World War II'), wiki('German occupation of Lithuania during World War II')],
  },
  {
    name: 'Bessarabia and Northern Bukovina', owner: 'Romania', occupier: USSR, heldBy: SOVIET,
    years: [[1940, 1941]], land: [['Kingdom of Romania', 1939]],
    note: 'Romania gave them up in June 1940 after a Soviet ultimatum, and took them back in 1941. The peace treaty of 1947 confirmed them as Soviet.',
    sources: [wiki('Soviet occupation of Bessarabia and Northern Bukovina')],
  },
  {
    name: 'Western Soviet Union', owner: 'Soviet Union', occupier: 'Germany', heldBy: GERMAN,
    years: [[1942, 1944]], land: [['Union of Soviet Socialist Republics', 1939]],
    note: 'Germany invaded in June 1941 and was driven out of Soviet land by late 1944.',
    sources: [wiki('Reichskommissariat Ukraine'), wiki('German occupation of Byelorussia during World War II')],
  },
  {
    name: 'Transnistria and Odesa', owner: 'Soviet Union', occupier: 'Romania', heldBy: ['Kingdom of Romania'],
    years: [[1942, 1944]], land: [['Union of Soviet Socialist Republics', 1939]],
    note: 'Romania administered this area from 1941 to early 1944, as an ally of Germany.',
    sources: [wiki('Transnistria Governorate')],
  },
  {
    name: 'Eastern Karelia', owner: 'Soviet Union', occupier: 'Finland', heldBy: ['Republic of Finland'],
    years: [[1942, 1944]], land: [['Union of Soviet Socialist Republics', 1939]],
    note: 'Finland held this area from 1941 to 1944, during its second war with the Soviet Union.',
    sources: [wiki('Finnish military administration in Eastern Karelia')],
  },
  ...(
    [
      ['Germany', GERMAN],
      ['Italy', ['Kingdom of Italy']],
      ['Bulgaria', ['Kingdom of Bulgaria']],
      ['Hungary', ['Kingdom of Hungary']],
    ] as const
  ).map(
    ([occupier, heldBy]): Occupation => ({
      name: 'Yugoslavia', owner: 'Yugoslavia', occupier, heldBy: [...heldBy],
      years: [[1941, 1944]], land: [['Kingdom of Yugoslavia', 1940]],
      note: 'Germany and its allies invaded in April 1941 and divided the country. Partisans and Soviet troops drove them out in 1944 and 1945.',
      sources: [wiki('World War II in Yugoslavia')],
    }),
  ),
  ...(
    [
      ['Germany', GERMAN],
      ['Italy', ['Kingdom of Italy']],
      ['Bulgaria', ['Kingdom of Bulgaria']],
    ] as const
  ).map(
    ([occupier, heldBy]): Occupation => ({
      name: 'Greece', owner: 'Greece', occupier, heldBy: [...heldBy],
      years: [[1941, 1944]], land: [['Kingdom of Greece', 1940]],
      note: 'Germany, Italy and Bulgaria divided Greece in 1941. Germany took over the Italian zone in 1943, and most of the country was freed in October 1944.',
      sources: [wiki('Axis occupation of Greece')],
    }),
  ),
  {
    name: 'Northern Italy', owner: 'Italy', occupier: 'Germany', heldBy: GERMAN,
    years: [[1944, 1944]], land: [['Kingdom of Italy', 1938]],
    note: 'Germany occupied the north and center in September 1943, when Italy changed sides, and set up a dependent state under Mussolini.',
    sources: [wiki('Italian Social Republic')],
  },
  {
    name: 'Hungary', owner: 'Hungary', occupier: 'Germany', heldBy: GERMAN,
    years: [[1944, 1944]], land: [['Kingdom of Hungary', 1937]],
    note: 'Germany occupied its ally in March 1944, when Hungary was looking for a way out of the war.',
    sources: [wiki('Operation Margarethe')],
  },
  {
    name: 'Northern Transylvania', owner: 'Romania, which had ceded it to Hungary in 1940', occupier: 'Germany', heldBy: GERMAN,
    years: [[1944, 1944]], land: [['Kingdom of Romania', 1939]],
    note: 'Germany occupied it with the rest of Hungary in March 1944. It went back to Romania after the war.',
    sources: [wiki('Operation Margarethe')],
  },

  // World War II in Africa and the Middle East
  {
    name: 'British Somaliland', owner: UK, occupier: 'Italy', heldBy: ['Italian Africa'],
    years: [[1940, 1940]], land: [['British Africa', 1939]], box: [40, 5, 52, 13],
    note: 'Italy took it in August 1940. British troops were back in March 1941.',
    sources: [wiki('Italian invasion of British Somaliland')],
  },
  {
    name: 'Italian East Africa', owner: 'Italy and Ethiopia', occupier: UK, heldBy: BRITISH,
    years: [[1941, 1950]], land: [['Italian Africa', 1939]], box: [33, -5, 52, 19],
    note: "British troops defeated Italy here in 1941. Ethiopia's emperor returned that year. Britain ran Italian Somaliland until 1950 and Eritrea until 1952.",
    sources: [wiki('East African campaign (World War II)'), wiki('British Military Administration (Eritrea)')],
  },
  {
    name: 'Eritrea', owner: 'Italy until 1947', occupier: UK, heldBy: BRITISH,
    years: [[1951, 1952]], land: [['State of Eritrea', 1992]],
    note: 'Britain took Eritrea from Italy in 1941 and ran it until 1952, when it was joined to Ethiopia.',
    sources: [wiki('British Military Administration (Eritrea)')],
  },
  {
    name: 'Libya', owner: 'Italy until 1947', occupier: UK, heldBy: BRITISH,
    years: [[1944, 1951]], land: [['Kingdom of Libya', 1953]],
    note: 'Britain and France took Libya from Italy by 1943. It became independent in December 1951.',
    sources: [wiki('British Military Administration (Libya)')],
  },
  {
    name: 'Southwestern Libya', owner: 'Italy until 1947', occupier: 'France', heldBy: ['French Africa'],
    years: [[1944, 1951]], land: [['Kingdom of Libya', 1953]],
    note: 'Britain and France took Libya from Italy by 1943. It became independent in December 1951.',
    sources: [wiki('Allied occupation of Libya')],
  },
  {
    name: 'Iraq', owner: 'Iraq', occupier: UK, heldBy: ['British Empire'],
    years: [[1943, 1946]], land: [['Kingdom of Iraq', 1942]],
    note: 'British troops overthrew a government friendly to Germany in May 1941 and stayed until 1947. Iraq kept its king and its own government.',
    sources: [wiki('Anglo-Iraqi War')],
  },
  {
    name: 'Iran', owner: 'Iran', occupier: UK, heldBy: BRITISH,
    years: [[1942, 1945]], land: [['Pahlavi Dynasty', 1941]],
    note: 'Britain and the Soviet Union invaded in August 1941 to secure the oil fields and a supply route. British troops left by March 1946.',
    sources: [wiki('Anglo-Soviet invasion of Iran')],
  },
  {
    name: 'Northern Iran', owner: 'Iran', occupier: USSR, heldBy: SOVIET,
    years: [[1942, 1946]], land: [['Pahlavi Dynasty', 1941]],
    note: 'Britain and the Soviet Union invaded in August 1941. Soviet troops stayed until May 1946, longer than agreed.',
    sources: [wiki('Anglo-Soviet invasion of Iran'), wiki('Iran crisis of 1946')],
  },

  {
    name: 'Tunisia', owner: 'France', occupier: 'Germany', heldBy: GERMAN,
    years: [[1943, 1943]], land: [['French Africa', 1942]],
    note: 'German and Italian troops landed in November 1942 and surrendered in May 1943.',
    sources: [wiki('Tunisian campaign')],
  },

  // World War II in Asia and the Pacific
  {
    name: 'French Indochina', owner: 'France', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1941, 1945]], land: [['French Indochina', 1940]],
    note: 'Japanese troops arrived in 1940 and left the French administration in place until March 1945.',
    sources: [wiki('Japanese invasion of French Indochina'), wiki('French Indochina in World War II')],
  },
  {
    name: 'Malaya and northern Borneo', owner: UK, occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1942, 1945]], land: [['British Colonial Empire', 1941]], box: [95, -1, 120, 12],
    note: 'Japan invaded in December 1941 and held them until September 1945.',
    sources: [wiki('Japanese occupation of Malaya'), wiki('Japanese occupation of British Borneo')],
  },
  {
    name: 'Philippines', owner: 'Philippines, then under the United States', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1942, 1945]], land: [['United States of America', 1941]], box: [115, 4, 128, 22],
    note: 'Japan invaded in December 1941 and held most of the islands until 1945.',
    sources: [wiki('Japanese occupation of the Philippines')],
  },
  {
    name: 'Dutch East Indies', owner: 'Netherlands', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1942, 1945]], land: [['Dutch East Indies', 1941]],
    note: 'Occupied from March 1942 to August 1945. Indonesia declared independence two days after Japan surrendered.',
    sources: [wiki('Japanese occupation of the Dutch East Indies')],
  },
  {
    name: 'Burma', owner: UK, occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1943, 1944]], land: [['British Raj', 1942]],
    note: 'Occupied from 1942 to 1945.',
    sources: [wiki('Japanese occupation of Burma')],
  },
  {
    name: 'New Guinea and the Solomon Islands', owner: 'Australia and the United Kingdom', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1943, 1945]], land: [['British Colonial Empire', 1942]], box: [130, -13, 165, 1],
    note: 'Japan landed in early 1942. Allied troops pushed it back from 1943 until the end of the war.',
    sources: [wiki('New Guinea campaign')],
  },
  {
    name: 'Portuguese Timor', owner: 'Portugal', occupier: 'Japan', heldBy: ['Empire of Japan'],
    years: [[1943, 1945]], land: [['Estado Novo', 1942]], box: [124, -10, 128, -8],
    note: 'Japan held it from February 1942 to September 1945, although Portugal was neutral.',
    sources: [wiki('Battle of Timor')],
  },

  // After World War II
  ...(
    [
      [US, AMERICAN],
      [UK, ['British Empire']],
      ['France', ['French Fourth Republic']],
      [USSR, SOVIET],
    ] as const
  ).flatMap(([occupier, heldBy]): Occupation[] => [
    {
      name: 'Germany', owner: 'Germany', occupier, heldBy: [...heldBy],
      years: [[1945, 1949]], land: [['Federal Republic of Germany', 1950], ['German Democratic Republic', 1949]],
      note: 'The four Allies divided Germany into zones in 1945. West Germany and East Germany were founded in 1949. The zones on this map are coarse.',
      sources: [wiki('Allied-occupied Germany')],
    },
    {
      name: 'Austria', owner: 'Austria', occupier, heldBy: [...heldBy],
      years: [[1945, 1946]], land: [['Republic of Austria', 1937]],
      note: 'The four Allies divided Austria into zones in 1945. It had its own government from that year, and the troops left in 1955.',
      sources: [wiki('Allied-occupied Austria')],
    },
  ]),
  {
    name: 'Saar', owner: 'Germany', relation: 'a protectorate of', occupier: 'France', heldBy: ['French Fourth Republic'],
    years: [[1945, 1957]], land: [['Federal Republic of Germany', 1958]], box: [6.2, 49, 7.6, 49.7],
    note: 'France separated the Saar from Germany after the war. Its people voted against staying apart in 1955, and it joined West Germany in 1957.',
    sources: [wiki('Saar Protectorate')],
  },
  {
    name: 'Hungary', owner: 'Hungary', occupier: USSR, heldBy: SOVIET,
    years: [[1945, 1946]], land: [['Hungary', 1947]],
    note: 'Soviet troops arrived in 1944 and pushed out the German army by April 1945. They stayed after the peace treaty of 1947.',
    sources: [wiki('Military occupations by the Soviet Union')],
  },
  {
    name: 'Romania', owner: 'Romania', occupier: USSR, heldBy: SOVIET,
    years: [[1945, 1946]], land: [['Kingdom of Romania', 1947]],
    note: 'Soviet troops arrived in 1944 and stayed until 1958. Romania kept its king until 1947 and its own government.',
    sources: [wiki('Soviet occupation of Romania')],
  },
  {
    name: 'Bulgaria', owner: 'Bulgaria', occupier: USSR, heldBy: SOVIET,
    years: [[1945, 1946]], land: [["People's Republic of Bulgaria", 1947]],
    note: 'Soviet troops arrived in September 1944 and left in 1947. Bulgaria kept its own government.',
    sources: [wiki('Military occupations by the Soviet Union')],
  },
  {
    name: 'Manchuria', owner: 'China', occupier: USSR, heldBy: SOVIET,
    years: [[1946, 1947]], land: [['Republic of China', 1931]], box: [115, 38, 136, 54],
    note: 'Soviet troops defeated Japan here in August 1945 and left in May 1946.',
    sources: [wiki('Soviet occupation of Manchuria')],
  },
  {
    name: 'Northern Korea', owner: 'Korea', occupier: USSR, heldBy: SOVIET,
    years: [[1946, 1947]], land: [["Democratic People's Republic of Korea", 1948]],
    note: 'The Soviet Union and the United States divided Korea when Japan surrendered in 1945. North Korea was founded in 1948.',
    sources: [wiki('Division of Korea')],
  },
  {
    name: 'Southern Korea', owner: 'Korea', occupier: US, heldBy: AMERICAN,
    years: [[1946, 1947]], land: [['Republic of Korea', 1948]],
    note: 'The Soviet Union and the United States divided Korea when Japan surrendered in 1945. South Korea was founded in 1948.',
    sources: [wiki('United States Army Military Government in Korea')],
  },
  {
    name: 'Japan', owner: 'Japan', occupier: US, heldBy: AMERICAN,
    years: [[1946, 1952]], land: [['Japan', 1973]],
    note: 'Allied troops, mostly American, occupied Japan from its surrender in 1945 until April 1952. The Japanese government kept working under them.',
    sources: [wiki('Occupation of Japan')],
  },
  {
    name: 'Okinawa and nearby islands', owner: 'Japan', occupier: US, heldBy: AMERICAN,
    years: [[1945, 1945], [1953, 1972]], land: [['Japan', 1973]], box: [122, 20, 146, 31],
    note: 'The United States took Okinawa in 1945 and ran it until May 1972, twenty years longer than the rest of Japan.',
    sources: [LIST],
  },

  // Since the 1950s
  {
    name: 'Sinai', owner: 'Egypt', occupier: 'Israel', heldBy: ['State of Israel'],
    years: [[1956, 1957], [1967, 1982]], land: [['Republic of Egypt', 1955]],
    note: 'Israel held the peninsula from late 1956 to March 1957, and again from the 1967 war. It gave it back in stages, ending in 1982, after a peace treaty with Egypt.',
    sources: [wiki('Suez Crisis'), LIST],
  },
  {
    name: 'Namibia', owner: 'Namibia', occupier: 'South Africa', heldBy: ['South Africa'],
    years: [[1967, 1989]], land: [['Namibia', 1990]],
    note: 'South Africa ran it under a League of Nations mandate, which the UN ended in 1966. In 1971 the International Court of Justice found its continued presence illegal. Namibia became independent in 1990.',
    sources: [{ title: 'ICJ advisory opinion, 1971', url: 'https://www.icj-cij.org/en/case/53' }],
  },
  {
    name: 'East Timor', owner: 'East Timor', occupier: 'Indonesia', heldBy: ['Republic of Indonesia'],
    years: [[1976, 1999]], land: [['East Timor', 2006]],
    note: 'Indonesia invaded in December 1975, days after East Timor declared independence from Portugal, and left in 1999 after a vote. The UN then ran it until 2002.',
    sources: [wiki('Indonesian occupation of East Timor')],
  },
  {
    name: 'Northern Cyprus', owner: 'Cyprus', occupier: 'Turkey', heldBy: ['Turkish Republic of Northern Cyprus'],
    years: [[1976, 2026]], land: [['Turkish Republic of Northern Cyprus', 1976]],
    note: 'Turkey invaded in 1974 after a coup backed by Greece. Turkish Cypriots declared a state here in 1983, which only Turkey recognizes. The UN Security Council called that invalid.',
    sources: [wiki('Northern Cyprus'), wiki('Turkish invasion of Cyprus')],
  },
  {
    name: 'Northern Afghanistan', owner: 'Afghanistan', occupier: USSR, heldBy: SOVIET,
    years: [[1979, 1989]], land: [['Republic of Afghanistan', 1978]],
    note: 'Soviet troops entered in December 1979 to support the Afghan communist government against rebels, and left in February 1989.',
    sources: [wiki('Soviet–Afghan War')],
  },
  {
    name: 'Southern Lebanon', owner: 'Lebanon', occupier: 'Israel', heldBy: ['State of Israel'],
    years: [[1983, 1986], [2006, 2006]], land: [['Lebanon', 1982]],
    note: 'Israel invaded in 1982, held a strip along the border until 2000, and fought in the south again in 2006.',
    sources: [wiki('1982 Lebanon War'), wiki('South Lebanon conflict (1985–2000)')],
  },
  {
    name: 'Kuwait', owner: 'Kuwait', occupier: 'Iraq', heldBy: ['Iraqi Republic'],
    years: [[1990, 1990]], land: [['State of Kuwait', 1989]],
    note: 'Iraq invaded in August 1990 and declared Kuwait annexed. A coalition led by the United States drove it out in February 1991.',
    sources: [wiki('Gulf War')],
  },
  {
    name: 'South Ossetia', owner: 'Georgia', occupier: 'Russia', heldBy: ['Russian-occupied territories'],
    years: [[1992, 2026]], land: [['Russian-occupied territories', 1992]], box: [40, 40, 48, 45],
    note: 'It broke away from Georgia in a war in 1991 and 1992. Russia has kept troops there and recognized it as a state after its 2008 war with Georgia. Most countries see it as part of Georgia.',
    sources: [wiki('South Ossetia'), wiki('Occupied territories of Georgia')],
  },
  {
    name: 'Transnistria', owner: 'Moldova', relation: 'held with the support of', occupier: 'Russia', heldBy: ['Russian-occupied territories'],
    years: [[1992, 2026]], land: [['Russian-occupied territories', 1992]], box: [27, 45, 31, 49],
    note: 'It broke away from Moldova in a war in 1992. Russian troops have stayed there since. No UN member recognizes it as a state.',
    sources: [wiki('Transnistria')],
  },
  {
    name: 'Nagorno-Karabakh and nearby districts', owner: 'Azerbaijan', occupier: 'Armenian forces', heldBy: ['Republic of Armenia'],
    years: [[1992, 2023]], land: [['Azerbaijan', 'today']],
    note: 'The Armenian majority of Nagorno-Karabakh declared independence as the Soviet Union ended, and Armenian forces won the war that followed. Azerbaijan took back the districts around it in 2020 and the rest in 2023.',
    sources: [wiki('United Nations Security Council Resolution 853'), wiki('Nagorno-Karabakh conflict')],
  },
  {
    name: 'Iraq', owner: 'Iraq', occupier: 'United States and its allies', heldBy: ['Iraqi Republic'],
    years: [[2003, 2004]], land: [['Iraqi Republic', 2002]],
    note: 'A coalition led by the United States invaded in March 2003 and governed until June 2004. Its troops stayed until 2011, with the agreement of the new Iraqi government.',
    sources: [wiki('Occupation of Iraq (2003–2011)')],
  },
  ...(
    [
      [2022, 2023, 'Ukraine, 2023'],
      [2024, 2024, 'Ukraine, 2024'],
      [2025, 2025, 'Ukraine, 2025'],
      [2026, 2026, 'Ukraine, 2026'],
    ] as const
  ).map(([first, last, area]): Occupation => ({
    name: 'Eastern and southern Ukraine', owner: 'Ukraine', occupier: 'Russia', heldBy: ['Russian Federation'],
    years: [[first, last]], land: [[area, 'drawn']],
    except: [['Russian Federation', 2014]],
    note: 'Russia invaded in February 2022 and declared four regions annexed that September, which the UN General Assembly rejected. Forces backed by Russia had held part of the Donbas since 2014, which this map does not show. With Crimea, Russia held about 19% of Ukraine in December 2026. The front line is drawn by hand for the end of each year and is approximate.',
    sources: [
      wiki('Russian-occupied territories of Ukraine'),
      { title: 'Sounding Maps, December 2026', url: 'https://soundingmaps.com/russia-ukraine-territory-map/' },
      { title: 'Institute for the Study of War, 24 December 2026', url: 'https://www.criticalthreats.org/analysis/russian-offensive-campaign-assessment-december-24-2026' },
    ],
  })),
  {
    name: 'Southwestern Syria', owner: 'Syria', occupier: 'Israel', heldBy: ['State of Israel'],
    years: [[2025, 2026]], land: [['Southwestern Syria, 2025', 'drawn']], except: [['State of Israel', 2024], ['Lebanon', 2024], ['Kingdom of Jordan', 2024]],
    note: 'When the Syrian government fell in December 2024, Israeli forces moved into the UN buffer zone beside the Golan Heights and beyond it. One estimate is about 400 square kilometers. Israel says it is there for its security, and Syria asks for a return to the line of 1974. The outline is approximate.',
    sources: [
      { title: 'Alhurra, 24 December 2026', url: 'https://alhurra.com/en/64002' },
      wiki('Israeli invasion of Syria (2024–present)'),
    ],
  },
  {
    name: 'Southern Lebanon', owner: 'Lebanon', occupier: 'Israel', heldBy: ['State of Israel'],
    years: [[2026, 2026]], land: [['Southern Lebanon, 2026', 'drawn']], except: [['State of Israel', 2024], ['Syrian Arab Republic', 2024]],
    note: 'Israel invaded in March 2026, during a war with Hezbollah, and holds a strip up to about 10 km deep, which it calls a security zone. Estimates are around 600 square kilometers. The outline is approximate.',
    sources: [
      { title: 'Al Jazeera, October 2026', url: 'https://www.aljazeera.com/news/2026/10/14/how-israels-yellow-line-is-reshaping-southern-lebanon' },
      { title: 'Asharq Al-Awsat, December 2026', url: 'https://english.aawsat.com/features/5355716-israeli-occupied-south-lebanon-edge-un-force-exits-after-decades' },
      wiki('Israeli occupation of Southern Lebanon (2026)'),
    ],
  },
]

/** A country that kept its own government and borders, but depended on a stronger one. */
export interface Satellite {
  /** Its name in the border data. */
  state: string
  /** The stronger country's name in the border data, and for the reader. */
  patron: string
  patronName: string
  from: number
  to: number
  note?: string
  sources: Source[]
}

const SATELLITE = wiki('Satellite state')
const soviet = (state: string, from: number, to: number, note?: string): Satellite => ({
  state, patron: SOVIET[0], patronName: USSR, from, to, note, sources: [SATELLITE],
})

export const SATELLITES: Satellite[] = [
  soviet("Mongolian People's Republic", 1924, 1990),
  soviet('Republic of Poland', 1945, 1989),
  soviet("People's Socialist Republic of Albania", 1946, 1961, 'Albania broke with the Soviet Union in 1961 and turned to China.'),
  soviet("People's Republic of Bulgaria", 1946, 1990),
  soviet('Socialist Republic of Romania', 1948, 1989, 'Romania followed a more independent foreign policy from the 1960s on.'),
  soviet('Czechoslovakia', 1948, 1989, 'Soviet troops and their allies invaded in August 1968 to stop reforms, and stayed until 1991.'),
  soviet('German Democratic Republic', 1949, 1990),
  soviet('Hungary', 1949, 1949),
  soviet("Hungarian People's Republic", 1949, 1989, 'Soviet troops put down an uprising in 1956.'),
  {
    state: 'Independent State of Croatia', patron: 'Nazi Germany', patronName: 'Germany', from: 1941, to: 1944,
    note: 'Germany and Italy set it up after they invaded Yugoslavia.',
    sources: [wiki('Puppet state')],
  },
]
