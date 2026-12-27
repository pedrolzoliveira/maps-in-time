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

## Disputed territories

`disputes.ts` holds the seven disputes, with who holds and claims each one and the sources. To add one, write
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

Land that was only occupied in a war is still counted when the data draws it as the empire's own.

## What came before and after a state

`src/lineage.ts` links states by land, not by historical succession. It takes the land a state held at its
greatest extent and finds who held each part just before and just after. So conquerors and neighbours appear
too, and a successor that held none of the land does not. Hand-researched succession could replace this later.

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
  but many others are not marked, such as the parts of Ukraine that Russia has held since 2014 and 2022, and
  Northern Cyprus.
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
