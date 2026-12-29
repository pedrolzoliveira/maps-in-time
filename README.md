# Maps in Time

**Maps in Time** is an open-source web project that visualizes how territorial boundaries and administrative control change over time.

The project focuses on representing **historical states of the world map** using time-based data and documented sources.

---

## Overview

Maps in Time allows users to explore geographic territories across different points in time.

For a given year, the map displays:

* Territorial boundaries
* Which entities exercised control
* Which entities asserted claims
* Whether a territory is disputed during that period

The search box finds any country or empire in the data by name, and goes to its place and years.
Other names it understands, such as "Persia", are listed in `data/aliases.ts`.

All data is time-scoped and source-based.

---

## Scope

This project:

* Models territorial data as it existed at specific moments in time
* Supports overlapping and concurrent assertions
* Makes no assumptions beyond what is explicitly represented in the data

The map is a visualization of structured historical information.

---

## Empires

A state and its colonies, dominions or vassals count as one empire, such as the British Empire.
Clicking any part selects the whole empire, and the panel lists its parts in that year. Click a part to see it alone.

Which states belong to which empire, and when, is in `data/empires.ts`.

---

## Population and religions

The switch at the top right changes what the colors on the map mean. It follows the chosen year, and `?show=population` or
`?show=religions` in the address opens the site that way.

* **Borders:** a color for each state
* **Population:** a heat map of how many people lived in each place, with the borders on top. The card says how many lived in the whole
  world that year, and what other researchers estimate. Drag the ends of its color scale to see emptier or busier places. The
  address keeps the scale in people per km², such as `?show=population&scale=0.01-300`. A box hides the borders and names, which
  `?show=population&borders=off` does too
* **Religions:** a color for each group of religions. Where a state has several, it is covered in squares. If the shares are
  known, each religion has its share of the squares. Otherwise all have the same number, which says nothing about their size.
  Gray means that there is no data

Population has two sources, and the card switches between them. The map starts with HYDE. The other one, Stadestér,
combines the populations of cities with estimates from HYDE and others. They differ most before 1600, and `?estimates=stadester` in the address opens the site with it.
The numbers in the panel and the GIFs follow the choice.

Clicking land without a state counts the people around it, within 100 to 1,000 km. In the population view, so does a right click or a long press
on any land.

Selecting a state also shows about how many people lived inside its borders, their share of the world, and its religions. These are
rough estimates, more so the further back they go. [data/README.md](data/README.md) explains how they are made.

---

## Following a state

Click a state, then choose how to follow it:

* **On the map** outlines the land it held at its greatest extent and shows who held that land in any year
* **Who held this land** branches out to the states that held its land before and after
* **Who came from whom** branches out to the states it succeeded and the states that succeeded it, whether or not they shared land

The first two link states by shared land. The last one uses the links that volunteers record in
[Wikidata](https://www.wikidata.org), the database behind Wikipedia, which has gaps. See [data/README.md](data/README.md).

---

## Disputed territories

Disputed territories are represented by:

* Multiple assertions applying to the same time range
* A dispute flag indicating overlapping or contested status

The project does not attempt to resolve disputes.
It represents the data as provided.

Clicking one shows what each side bases its claim on, with links to what supports it.

---

## Claimed land

Land that a state claimed but did not hold is dotted, such as Patagonia, which Spain claimed in 1800. Clicking it shows
who claimed it, what each claim rested on, links to what supports it, and who held the land meanwhile. Selecting a state
lists its claims in that year. A link shows that a claim was made, not that it was right.

The claims are written by hand in `data/claims.ts` and cover only the Americas so far. [data/README.md](data/README.md)
explains how to add one.

---

## Occupied land and satellite states

Since 1900, land that a country held but that was not its own is striped, such as Greenland under the United States in
1945. Clicking it shows whose land it was, the dates and the sources. Selecting a country such as the Soviet Union puts a dashed line
around its satellite states. Both lists are written by hand in `data/control.ts`.

The list at the bottom left of the map has the occupied, claimed and disputed lands in
the chosen year. Clicking one goes to it.

---

## Wars

The search box also finds wars, by name or by another name such as "WW2". The **Wars** button lists those of the chosen
year and the best known ones. Choosing a war plays the map through its years, plus one before and one after. Each year shows:

* What the Wikipedia article says about that year, in its own words
* The battles and other events of the year, also marked on the map
* The states that are known to have taken part

The borders change once a year, so the map shows land that changed hands, not the front lines.

---

## GIFs

The **GIF** button makes an animated picture of the map to share. Choose the years, the colors, and either the whole world or the part
on the screen. A long span skips some years, early ones the most. The population stops where its estimates end: 2023 in HYDE and 2025 in Stadestér.
Its colors use the scale that is set on the map.

The GIF is made in the visitor's own browser and isn't sent anywhere. The site only [counts](#visit-counts) that one was made.
Each GIF has the credits that the data licenses ask for, and says that it was made with mapsintime.org.

---

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.18 or newer and [Git](https://git-scm.com/).

```sh
git clone https://github.com/pedrolzoliveira/maps-in-time.git
cd maps-in-time
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173. Press Ctrl+C to stop it.

`npm test` runs the tests, and `npm run build` makes the static site in `dist/`.

Every change to `main` is published to https://mapsintime.org/.

---

## Contributing

Everyone is welcome to help, with or without code.

* **Report a mistake or suggest an idea:** [open an issue](https://github.com/pedrolzoliveira/maps-in-time/issues/new).
  For a wrong border, name or date, include the place, the year and a source.
* **Change something yourself:** fork the repository, follow the steps above to run it, and open a pull request.
  Run `npm test` and `npm run build` first.

Search names are in `data/aliases.ts`. How the borders, disputes and claims are made is in [data/README.md](data/README.md).

---

## Visit counts

https://mapsintime.org/ counts its visits and the GIFs that people make, to show whether people use the map. It uses
[GoatCounter](https://www.goatcounter.com), an open-source counter that sets no cookies and doesn't follow anyone to other sites.

**[See the counts](https://mapsintime.goatcounter.com/)**. They are open to everyone. GIFs are listed there as `gif-made`.

* **What is counted for a visit:** that it happened, the site it came from, the browser and operating system, the screen size, the
  language, and the country or region
* **What is counted for a GIF:** only that one was made. The request says nothing about the GIF, but like any request it shows
  GoatCounter the browser, language and IP address, which it uses as it does for a visit
* **What is not counted:** the years, view and area of a GIF, the years, countries and wars that you open, what you search for, and
  how long you stay

GoatCounter works out the country from the IP address. It keeps a visitor's IP address and browser in memory for up to eight hours,
so that reloading the page doesn't count as a new visit, and never saves the IP address. See its
[privacy policy](https://www.goatcounter.com/help/privacy).

Copies of the site that run elsewhere, such as on your computer, are not counted. The code is in `index.html` and `src/counter.ts`.

---

## Data

Borders come from [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and simplified for this project. It ends in 2024. The years 2025 and 2026 carry its last borders forward, with the largest changes
added by hand from the sources that the map links to. 2026 goes up to 27 December.
See [data/README.md](data/README.md) for the changes, the known limits, and how to rebuild the file.

Population is counted from [HYDE 3.3](https://doi.org/10.24416/UU01-94FNH0) by Kees Klein Goldewijk and others, Utrecht University, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and also from [Stadestér 1.0](https://zenodo.org/records/17180328) by Vis Tacitus and
Aust Kätzchen, under the [MIT License](public/data/stadester/LICENSE.txt). Religions come from
[Wikipedia](https://en.wikipedia.org), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and [Wikidata](https://www.wikidata.org), which is in the public domain.

The previews in the panel, and what a war's page says about each year, are loaded from Wikipedia in the visitor's browser. Their text is under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and each image has its own license, linked below it.

---

## License

MIT License for the code. The border data keeps its own license, described above.
