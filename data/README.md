# Border data

The borders come from [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) v0.2.2
([Zenodo](https://zenodo.org/records/24518977)), described in
[this paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC11822181/). It is licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The MIT license of this repository does not
cover it, or `public/data/territories.topo.json`, which is made from it. The site must credit Cliopatria
and say that the data was changed.

## Changes made to the data

- Composite rows are left out. Their names are in parentheses, such as "(British Empire)", and their
  members already cover the same land. Members keep the link in `memberOf`.
- Borders are simplified to about 2 km.
- Only the name, years, membership, Wikipedia title and Wikidata id are kept.
- Each territory gets a color number, chosen so that neighbours differ and an empire's members match.
- A few countries that the data paints as part of another one get their land back, such as Czechoslovakia from
  1969 to 1991. `corrections.ts` lists each change and why.

## After 2024

The border data ends in 2024. `npm run data:prepare` carries its last borders forward to `LAST_YEAR` in `src/timeline.ts`,
and then makes the changes in `recent.ts`, which were looked up by hand. The last year isn't over, so the map says up to
which day it goes (`LAST_DAY`). Changes so far:

- **Syria, 2025:** the rebels took over the government in December 2024, so their land joins the Syrian Arab Republic. The data paints
  the Kurdish-led northeast as rebel land too, although it kept its own administration until 2026.
- **Ukraine, 2022 on:** the land that Russia holds, which the data misses. The front line of each year is in `drawn-areas.ts`. It is drawn by
  hand past towns that reports name, so it can be 10 km off. The areas come out 3 to 7% below published estimates, partly because
  the data draws all of Ukraine about 3% too small. Small strips in the Kharkiv and Sumy regions are left out.
- **Southwestern Syria, 2025 on, and southern Lebanon, 2026:** the strips that Israel holds, also drawn by hand.

Looked at and left out:

- Civil wars where the data draws one country, as it does before 2025: the rival government of the Rapid Support Forces in western
  Sudan, the Houthis in Yemen, M23 in eastern Congo, Suwayda in Syria, and Mali and Myanmar.
- Somaliland, which Israel recognized in December 2025. The data has always drawn it as Somalia.
- Changes too small to see: the border treaty of Kyrgyzstan and Tajikistan of 2025, and land held along the border of Thailand and Cambodia.
- Land that did not change hands: Greenland, where the agreement of 2026 leaves Danish sovereignty alone, and Alberta,
  which voted to stay in Canada. Venezuela, Iran and Cuba had crises, but keep the same state on the map.
- Nauru, which became Naoero in 2026, is not in the data.

To add a year, change `LAST_YEAR` and `LAST_DAY`, extend the years in `recent.ts`, `control.ts`, `disputes.ts` and `empires.ts`,
and run `npm run data:prepare` and `npm run data:wars`. When a new version of the border data covers these years, change `SOURCE_ENDS` and remove
what it replaces.

## Occupied land and satellite states

The border data paints wartime occupations as the occupier's own land and has no field that says otherwise.
`control.ts` lists the occupations and puppet states since 1900 by hand, with sources, and the satellite states
separately. An occupation is listed when the data gives the land to another country that held it by force and
whose claim was not settled. Colonies, and land ceded in a treaty, are not listed.

`npm run data:prepare` cuts each outline from the borders: the part of the owner's land that the occupier holds in
the data. It writes them to `public/data/occupied.topo.json`. So the stripes show in the years the data gives, which can
be off by a year or more. The notes have the actual dates. To add an occupation, write its entry in `control.ts` and
run the command again. It warns if the occupier holds none of that land.

Known gaps: land that Hungary and Bulgaria got in 1938 to 1940 by treaty or award is not marked, nor is the part of the Donbas
that forces backed by Russia held from 2014 to 2021.

## Claimed land

`claims.ts` lists land that a state claimed but did not hold, by hand. It covers Spain in the Americas from the 1760s, and
the states that claimed the same land after it. Each claim needs what it rested on and at least one source, such as a
treaty. To add one:

1. Write its entry in `claims.ts`. If the land is already there, add a claim to it.
2. Draw a rough outline on https://geojson.io and put its coordinates in `claimed-areas.ts`. It can run into the sea or
   over a border, because it is cut to the countries in `land`.
3. Run `npm run data:prepare`, which writes `public/data/claims.topo.json`.

The command leaves out what the claimant holds in the border data, so a claim shrinks as the state takes the land. Most of
these limits were never surveyed, so the outlines are approximate, and the notes say where a later line stands in.

Known gaps: the claims of France before 1763 and of Russia in North America are not listed, nor is any claim outside the
Americas.

## Disputed territories

`disputes.ts` holds the seven disputes, with who holds and claims each one, what each side bases its claim on, and the sources. To add one, write
its entry there and its outline in `scripts/data/disputes.ts`, then run `npm run data:prepare`. The outlines are
land that changed hands between two years of the border data, except Gaza, which comes from
[Natural Earth](https://www.naturalearthdata.com/). They are approximate.

## Empires

The data splits an empire into several states, such as "British Raj" and "British Africa". `empires.ts` says which
ones count as one empire, and `src/empires.ts` applies it when the site loads, so the border file doesn't change.

- Most empires come from the data's own `memberOf` groups. Groups of rival states, such as the Taifas of Iberia,
  are left out.
- Colonies and dominions that the data doesn't link are added by hand with their years, such as Australia until 1931
  and the Belgian Congo from 1908.
- Leftover names such as "British Colonial Empire" are replaced by the empire's name.
- Each French regime is an empire of its own, because the data gives each one its own name.
- From 1895 to 1897 the data swaps the names of Iran and the Dutch East Indies. This is corrected here too.

Land that was only occupied in a war is not part of an empire, even where the data draws it as the empire's own.
It is striped instead (see below).

## What came before and after a state

`src/lineage.ts` links states by land, not by historical succession. It takes the land a state held at its
greatest extent and finds who held each part just before and just after. So conquerors and neighbours appear
too, except where they only occupied the land (see above), and a successor that held none of the land does not.
For succession, see below.

The "Who held this land" view shows every link where at least 1% of either state's land passed between the two.
Smaller ones are mostly slivers from simplified borders. A state too small for the grid that measures a worldwide
empire, such as Malta, is looked up at one point inside it.

## Who came from whom

`public/data/succession.json` holds links between states from [Wikidata](https://www.wikidata.org), which is in the
public domain (CC0). They are made by volunteers, so some are missing or debatable. The best place to fix one is Wikidata.

- Links come from the properties "replaces", "replaced by", "separated from", "merged into", "follows" and
  "followed by". The last two only give an order, so the view words them differently and lists them later.
- A link that Wikidata has on only one of two states counts for both.
- States that are not on the map are shown too, if they have a date and did more than "follow" another one.
- More than a third of the states on the map have no link at all. The view says so and doesn't guess from land.

`npm run data:succession` reads the links again.

## Population

`public/data/population.json` says how many people lived inside each territory. It is counted from
[HYDE 3.3](https://doi.org/10.24416/UU01-94FNH0), a grid of the world's population
([paper](https://doi.org/10.5194/essd-9-927-2017)), which is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The site must credit it.

- HYDE has an estimate for every 1,000 years until 1 CE, every 100 years until 1700, every 10 years until 1950, and every year until
  2023. Years in between are read as steady growth, so a plague or a war between two estimates doesn't show. After 2023 the last estimate stays.
- The people of a cell are spread evenly over its land. Cells that are mostly sea move to the closest land, because the borders are
  drawn less exactly than the grid.
- An empire has the people of all its parts. Land that was only occupied counts for the occupier, as the map draws it.
- HYDE works back from the countries of today, so numbers for old states are rough, and other historians give other ones.
- For 2023 the large countries come out within a few percent of published numbers. Very small ones can be far off, such as Monaco and Gaza, and
  the smallest islands have none.

### Stadestér

Visitors can switch to [Stadestér 1.0.1](https://zenodo.org/records/17180328) by Vis Tacitus and Aust Kätzchen, a second set of estimates on a grid of
the same size, under the MIT License. Its files are in `public/data/stadester/`, with the license, and are made in the same way.

- It isn't independent. Its description says that it is based on HYDE, McEvedy and Jones, and others, with outliers replaced. We know of no
  outside review, and the authors use pen names.
- We use the same years as for HYDE until 1950, then every 10 years, and 2025. It also has every year since 1950, but its round decades
  don't line up with the years between them: the world loses 180 million people from 1950 to 1951.
- Some round years stand out before that too. The world has 947 million people in 1750 and 905 million in 1760.
- It has more people north of Mexico in 1500, about 5 million instead of 2. But Europe grows from about 45 million in 1300 to 64 million in 1400,
  across the Black Death, where HYDE falls from 79 to 57 million. The area around Cahokia still has about 18,000 people in 1500, long after the city was left.
- From 1975 on, far more of the land has nobody at all, because its method seems to change there.
- Its description says that the numbers in its pictures have their lowest byte first, but the highest one comes first.
- Small places can be far off, such as Singapore with 4.2 million people in 2023 instead of 5.9.

### Making the files again

After every `npm run data:prepare` that changes the territories:

```sh
curl -L -o data/raw/population.nc "https://zenodo.org/api/records/23208896/files/population.nc/content"
curl -L -o /tmp/stadester.zip "https://zenodo.org/api/records/17180328/files/stadester_population_rasters.zip/content"
unzip -j /tmp/stadester.zip -d data/raw/stadester
npm run data:population
```

To make only one of them, add its name: `npm run data:population -- stadester`, or `hyde`. The same goes for `data:heat`.

`npm run data:heat` makes the heat maps from the same files, one picture in `heat/` for each year that the source has, or every
10 years after 1700. The site loads only the picture closest to the chosen year. It has to be made again only when a source or
`LEAST`, `MOST` or `LEVELS` in `src/heat.ts` change, and then the number after `levels=` in `src/main.ts` has to change too.

The pictures are gray. Each pixel is as bright as its level, from 0.003 to 3,000 people per km² in 60 steps, and the site gives the levels
their colors, so that visitors can change the scale. HYDE has land with fewer people than that too, which stays blank.

It also writes `people/`, the same people in cells of half a degree, to count those around a place. Each cell is one byte, where every step is
about 8% more people. Counts come within a few percent of the full grid, except for very small islands.

`data/world.ts` has the lowest and highest estimates of the world's population that the
[US Census Bureau](https://www.census.gov/data/tables/time-series/demo/international-programs/historical-est-worldpop.html) collected, up to 1950.
Before 1000 BCE they are about half of HYDE's or less, so the map shows both.

The file of HYDE is 660 MB, an unchanged copy that [the authors of pastclim](https://zenodo.org/records/23208896) keep.

## Religions

`public/data/religions.json` holds the religions of each state. `npm run data:religions` reads them again, in this order:

1. The religion field of the infobox in the state's [Wikipedia](https://en.wikipedia.org) article, with percentages where it has them.
2. [Wikidata](https://www.wikidata.org) (CC0), "religion or worldview" and "official religion", where the article has none.

`ADDED` in `data/religions.ts` comes before both. It is written by hand for large states that the sources leave out or get wrong, and
each entry names the Wikipedia article that it is from.

- The file also says which group and color each religion belongs to and about when it began, to hide it before that.
- Few lists of past states have percentages. The map then gives every religion as many squares, even if one was far larger.
- Religions called a minority, or under 5%, are in the panel but not on the map. Judaism counts as a minority wherever a list has no
  percentages, except in the states in `JEWISH_STATES`.
- Percentages of a country of today are used from 1960 on, with the year they are about. They don't change along the way.
- A list is about the whole life of a state, so it can mix religions from different times.
- An empire's parts each have their own list. Where a part has none, it is gray.
- The World Religion Project (Correlates of War) has percentages since 1945, but its terms don't allow sharing the data.

## Wars

`public/data/wars.json` lists the wars and `public/data/war-events.json` what happened in them, both from
[Wikidata](https://www.wikidata.org) (CC0). `npm run data:wars` reads them again, which takes several minutes because
the service limits how much one computer can ask.

- Wars are items of any kind of war in Wikidata, and armed conflicts, rebellions and invasions, that have an
  article in the English Wikipedia and a known year. `wars.ts` lists the kinds,
  and a few wars that Wikidata calls something else.
- Events are battles, sieges, campaigns, treaties and the like that Wikidata calls part of a war, or of one of its
  campaigns. An event whose years don't fit the war is left out.
- A war without an end date ends with its last event, or is still going on if that was recent.
- The states that took part come from the war and its battles. A state counts from its first battle to its last. Many are missing.
  `SAME_STATE` in `wars.ts` matches countries of today with the states on the map, and `AT_WAR` lists by hand who was in the
  two world wars, year by year.
- "Best known" means that Wikipedia has an article in the most languages.
- Dates before 1582 are in the Julian calendar, as in history books.

What an article says about each year is not stored. `src/chronicle.ts` picks the sentences that name the year when a
visitor opens the war. A sentence can name a year without being about the war itself.

## Rebuilding

```sh
curl -L -o /tmp/cliopatria.zip "https://zenodo.org/api/records/24518977/files/Seshat-Global-History-Databank/cliopatria-v0.2.2.zip/content"
mkdir -p data/raw
unzip -j /tmp/cliopatria.zip '*/cliopatria.geojson.zip' -d /tmp
unzip /tmp/cliopatria.geojson.zip -d data/raw
npm install
npm run data:prepare
```

## Known limits

- Years are whole years, and `from` and `to` are both inclusive. BCE years are negative. Some ranges cross
  year 0, which does not exist in the BCE/CE calendar, so a year picker should skip it.
- Borders are approximate, and the data records neither uncertainty nor disputes. For example, Crimea is
  Russian from 2014 and Jerusalem is Israeli from 1967. `disputes.ts` adds seven well-known disputes by hand,
  but many others are not marked, such as Essequibo, which Venezuela claims from Guyana.
- Most of Prussia is drawn as "German Confederation" from 1815 to 1867, so Prussia nearly disappears just
  before it unifies Germany.
- The occupation of Germany is coarse. Berlin is Soviet from 1945 to 1948, and Cologne is American from
  1947 to 1949.
- Some colonies have odd names. Ibadan in Nigeria is "British Gold Coast" from 1900 to 1960.
- A small patch in Istanbul is labelled "Nazi Germany" from 1936 to 1944. This is probably an error.
- Land with no recorded state is simply missing, which covers much of the world in early years. People lived
  there, so the map should draw it as land and not leave it as empty sea.
- Some countries vanish for a few years and come back, often during a civil war or revolution. Mexico is
  missing from 1913 to 1919, and parts of China from 1864 to 1876 and between 1917 and 1928.
