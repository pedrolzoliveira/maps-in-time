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
  Russian from 2014 and Jerusalem is Israeli from 1967, with nothing to mark either as disputed.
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
