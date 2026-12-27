import type { Source } from './control.ts'

/**
 * Territorial disputes to mark on the map, written by hand. Each one describes the situation up to the
 * end of 2026, says who holds and who claims the land, and takes no side.
 */
export interface Dispute {
  name: string
  from: number
  to: number
  heldBy: string
  claimedBy: string
  /** What each claimant bases its claim on, in the order of `claimedBy`. This reports the claim and doesn't judge it. */
  claims: Basis[]
  note: string
  sources: Source[]
}

export interface Basis {
  by: string
  basis: string
  /** What the claimant points to, or an account of it. */
  sources: Source[]
}

const wiki = (title: string): Source => ({
  title: `Wikipedia: ${title}`,
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
})
const RESOLUTION_67_19 = { title: 'UN General Assembly resolution 67/19', url: 'https://www.un.org/unispal/document/auto-insert-187149' }
const PALESTINIANS: Basis = {
  by: 'Palestinians',
  basis: 'The right to self-determination and to their own state in the territory occupied since 1967, which the UN General Assembly reaffirmed in 2012.',
  sources: [RESOLUTION_67_19],
}

export const DISPUTES = {
  crimea: {
    name: 'Crimea',
    from: 2014,
    to: 2026,
    heldBy: 'Russia',
    claimedBy: 'Ukraine and Russia',
    claims: [
      {
        by: 'Ukraine',
        basis: 'Its constitution says that Crimea is an inseparable part of Ukraine.',
        sources: [
          { title: 'Constitution of Ukraine, article 134', url: 'https://rm.coe.int/constitution-of-ukraine/168071f58b' },
          { title: 'UN General Assembly resolution 68/262', url: 'https://digitallibrary.un.org/record/767565' },
        ],
      },
      {
        by: 'Russia',
        basis: 'The referendum of March 2014 and the accession agreement signed two days later. Its president also pointed to history and said that the transfer of Crimea to Ukraine in 1954 broke constitutional rules.',
        sources: [
          {
            title: 'Accession agreement, 2014',
            url: 'https://files.pca-cpa.org/pcadocs/ua-ru/01.%20RU%20Preliminary%20Objections/01.%20Exhibits/RU-34.pdf',
          },
          wiki('Crimean speech of Vladimir Putin'),
        ],
      },
    ],
    note: 'Russia took control in 2014 and declared it annexed. That year the UN General Assembly affirmed the territorial integrity of Ukraine and called the referendum held there invalid.',
    sources: [{ title: 'UN General Assembly resolution 68/262', url: 'https://digitallibrary.un.org/record/767565' }],
  },
  kashmir: {
    name: 'Kashmir',
    from: 1947,
    to: 2026,
    heldBy: 'India, Pakistan and China, each in part',
    claimedBy: 'India, Pakistan and China',
    claims: [
      {
        by: 'India',
        basis: 'The Instrument of Accession, which the ruler of Jammu and Kashmir signed in October 1947.',
        sources: [{
          title: 'Instrument of Accession, 1947',
          url: 'https://www.satp.org/satporgtp/countries/india/states/jandk/documents/actsandordinances/instrument_accession.htm',
        }],
      },
      {
        by: 'Pakistan',
        basis: 'It says that the people of Kashmir must decide in a vote, which a UN commission called for in 1949.',
        sources: [{ title: 'Ministry of Foreign Affairs of Pakistan', url: 'https://mofa.gov.pk/kashmir' }],
      },
      {
        by: 'China',
        basis: 'It holds that its border with Ladakh follows a customary line, which no treaty with China ever changed.',
        sources: [{ title: 'Letter of Zhou Enlai to Nehru, 1959', url: 'https://digitalarchive.umd.edu/document/100186/download' }],
      },
    ],
    note: 'India and Pakistan have both claimed the whole region since 1947. China holds Aksai Chin, which India also claims.',
    sources: [
      { title: 'Al Jazeera guide', url: 'https://aljazeera.com/news/2025/5/2/pahalgam-attack-a-simple-guide-to-the-kashmir-conflict' },
      { title: 'Council on Foreign Relations', url: 'https://www.cfr.org/articles/kashmir-what-know-about-disputed-region' },
    ],
  },
  westBank: {
    name: 'West Bank',
    from: 1967,
    to: 2026,
    heldBy: 'Israel, with limited Palestinian self-rule in parts since the 1990s',
    claimedBy: 'Palestinians, and Israel in part',
    claims: [
      PALESTINIANS,
      {
        by: 'Israel',
        basis: 'It points to the historic Jewish connection to the land, the League of Nations Mandate and its security, and says that no state had legitimate sovereignty there before 1967.',
        sources: [{
          title: 'Israeli Ministry of Foreign Affairs',
          url: 'https://embassies.gov.il/paris/NewsAndEvents/Pages/Israeli-Settlements-and-International-Law.aspx',
        }],
      },
    ],
    note: 'Israel has occupied the West Bank, including East Jerusalem, since the 1967 war. In 2024 the International Court of Justice found its continued presence unlawful, which Israel rejects.',
    sources: [{ title: 'ICJ advisory opinion, 2024', url: 'https://icj-cij.org/node/204176' }],
  },
  gaza: {
    name: 'Gaza Strip',
    from: 1967,
    to: 2026,
    heldBy: 'Israel until 2005. Hamas has governed since 2007, but Israel has held more than half since the ceasefire of October 2025',
    claimedBy: 'Palestinians',
    claims: [
      PALESTINIANS,
    ],
    note: 'Israel occupied Gaza in the 1967 war and withdrew its troops and settlements by 2005. Whether it still counts as occupied is disputed. The International Court of Justice found in 2024 that Israel kept key controls and still had obligations there. In November 2025 the UN Security Council backed an international Board of Peace and a Palestinian committee to run Gaza, but the committee had not taken over by December 2026.',
    sources: [
      { title: 'ICJ advisory opinion, 2024', url: 'https://icj-cij.org/node/204176' },
      wiki('Yellow Line (Gaza)'),
      wiki('Gaza Strip under Resolution 2803'),
      { title: "FDD's Long War Journal, December 2026", url: 'https://www.longwarjournal.org/archives/2026/12/new-israeli-pm-moves-to-empower-gaza-board-of-peace-idf-reports-33-ceasefire-violations-nov-25-to-dec-22.php' },
    ],
  },
  golan: {
    name: 'Golan Heights',
    from: 1967,
    to: 2026,
    heldBy: 'Israel',
    claimedBy: 'Syria and Israel',
    claims: [
      {
        by: 'Syria',
        basis: 'The land was Syrian until the war of 1967. The UN Security Council called it occupied Syrian territory in 1981.',
        sources: [{ title: 'UN Security Council resolution 497', url: 'https://www.un.org/unispal/document/auto-insert-180751' }],
      },
      {
        by: 'Israel',
        basis: 'Its Golan Heights Law of 1981, which its government defended with historical and security reasons.',
        sources: [wiki('Golan Heights Law')],
      },
    ],
    note: 'Israel took the area from Syria in 1967 and applied its own law there in 1981. The UN Security Council called that null and void. The United States recognized Israeli sovereignty in 2019.',
    sources: [
      { title: 'UN Security Council resolution 497', url: 'https://www.un.org/unispal/document/auto-insert-180751' },
      { title: 'UN press release, 2019', url: 'https://press.un.org/en/2019/sc13753.doc.htm' },
    ],
  },
  westernSahara: {
    name: 'Western Sahara',
    from: 1976,
    to: 2026,
    heldBy: 'Morocco for about 80%, and the Polisario Front for the rest',
    claimedBy: 'Morocco and the Sahrawi Arab Democratic Republic',
    claims: [
      {
        by: 'Morocco',
        basis: 'It says that the land was Moroccan before Spain came, and that its tribes were loyal to the sultan. In 1975 the International Court of Justice found ties of allegiance, but not sovereignty.',
        sources: [
          { title: 'ICJ advisory opinion, 1975', url: 'https://law.justia.com/cases/foreign/international/1975-icj-rep-12.html' },
          wiki('Advisory opinion on Western Sahara'),
        ],
      },
      {
        by: 'Sahrawi Arab Democratic Republic',
        basis: 'The independence that the Polisario Front proclaimed in February 1976, when Spain left.',
        sources: [{ title: 'Proclamation, 1976 (in French)', url: 'https://mjp.univ-perp.fr/constit/eh1976.htm' }],
      },
    ],
    note: 'Spain left in 1976. Mauritania also claimed part of the territory until 1979. The UN lists it as a non-self-governing territory, and a planned referendum has never been held. The UN mission there ended in 2026, when the Security Council did not agree to extend it.',
    sources: [
      { title: 'UN press release, 2026', url: 'https://press.un.org/en/2026/sc16498' },
      { title: 'UN mission background', url: 'https://minurso.unmissions.org/background' },
      { title: 'Middle East Institute', url: 'https://mei.edu/backgrounder/western-sahara/' },
    ],
  },
  taiwan: {
    name: 'Taiwan',
    from: 1949,
    to: 2026,
    heldBy: 'The Republic of China, usually called Taiwan',
    claimedBy: "The Republic of China and the People's Republic of China",
    claims: [
      {
        by: 'Republic of China',
        basis: 'It has governed the island since 1945, and its constitution of 1946 is still in force there.',
        sources: [
          { title: 'Constitution of the Republic of China', url: 'https://servat.unibe.ch/icl/tw00000_.html' },
          wiki('Constitution of the Republic of China'),
        ],
      },
      {
        by: "People's Republic of China",
        basis: 'It says that Taiwan has long been part of China, was returned by Japan after World War II, and passed to it as the successor of the Republic of China in 1949.',
        sources: [{
          title: 'White paper of 2022',
          url: 'https://interpret.csis.org/translations/the-taiwan-question-and-chinas-reunification-in-the-new-era/',
        }],
      },
    ],
    note: "The Republic of China's government moved to Taiwan in 1949. The People's Republic of China claims the island but has never governed it.",
    sources: [
      { title: 'Council on Foreign Relations', url: 'https://www.cfr.org/backgrounder/china-taiwan-relations-tension-us-policy-trump' },
    ],
  },
} satisfies Record<string, Dispute>
