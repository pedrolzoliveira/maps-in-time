/**
 * Territorial disputes to mark on the map, written by hand. Each one describes the situation up to 2024,
 * the last year of the border data, says who holds and who claims the land, and takes no side.
 */
export interface Dispute {
  name: string
  from: number
  to: number
  heldBy: string
  claimedBy: string
  note: string
  sources: { title: string; url: string }[]
}

export const DISPUTES = {
  crimea: {
    name: 'Crimea',
    from: 2014,
    to: 2024,
    heldBy: 'Russia',
    claimedBy: 'Ukraine and Russia',
    note: 'Russia took control in 2014 and declared it annexed. That year the UN General Assembly affirmed the territorial integrity of Ukraine and called the referendum held there invalid.',
    sources: [{ title: 'UN General Assembly resolution 68/262', url: 'https://digitallibrary.un.org/record/767565' }],
  },
  kashmir: {
    name: 'Kashmir',
    from: 1947,
    to: 2024,
    heldBy: 'India, Pakistan and China, each in part',
    claimedBy: 'India, Pakistan and China',
    note: 'India and Pakistan have both claimed the whole region since 1947. China holds Aksai Chin, which India also claims.',
    sources: [
      { title: 'Al Jazeera guide', url: 'https://aljazeera.com/news/2025/5/2/pahalgam-attack-a-simple-guide-to-the-kashmir-conflict' },
      { title: 'Council on Foreign Relations', url: 'https://www.cfr.org/articles/kashmir-what-know-about-disputed-region' },
    ],
  },
  westBank: {
    name: 'West Bank',
    from: 1967,
    to: 2024,
    heldBy: 'Israel, with limited Palestinian self-rule in parts since the 1990s',
    claimedBy: 'Palestinians, and Israel in part',
    note: 'Israel has occupied the West Bank, including East Jerusalem, since the 1967 war. In 2024 the International Court of Justice found its continued presence unlawful, which Israel rejects.',
    sources: [{ title: 'ICJ advisory opinion, 2024', url: 'https://icj-cij.org/node/204176' }],
  },
  gaza: {
    name: 'Gaza Strip',
    from: 1967,
    to: 2024,
    heldBy: 'Israel until 2005. Hamas has governed since 2007, with Israeli forces inside since 2023',
    claimedBy: 'Palestinians',
    note: 'Israel occupied Gaza in the 1967 war and withdrew its troops and settlements by 2005. Whether it still counts as occupied is disputed. The International Court of Justice found in 2024 that Israel kept key controls and still had obligations there.',
    sources: [{ title: 'ICJ advisory opinion, 2024', url: 'https://icj-cij.org/node/204176' }],
  },
  golan: {
    name: 'Golan Heights',
    from: 1967,
    to: 2024,
    heldBy: 'Israel',
    claimedBy: 'Syria and Israel',
    note: 'Israel took the area from Syria in 1967 and applied its own law there in 1981. The UN Security Council called that null and void. The United States recognized Israeli sovereignty in 2019.',
    sources: [
      { title: 'UN Security Council resolution 497', url: 'https://www.un.org/unispal/document/auto-insert-180751' },
      { title: 'UN press release, 2019', url: 'https://press.un.org/en/2019/sc13753.doc.htm' },
    ],
  },
  westernSahara: {
    name: 'Western Sahara',
    from: 1976,
    to: 2024,
    heldBy: 'Morocco for about 80%, and the Polisario Front for the rest',
    claimedBy: 'Morocco and the Sahrawi Arab Democratic Republic',
    note: 'Spain left in 1976. Mauritania also claimed part of the territory until 1979. The UN lists it as a non-self-governing territory, and a planned referendum has never been held.',
    sources: [
      { title: 'UN mission background', url: 'https://minurso.unmissions.org/background' },
      { title: 'Middle East Institute', url: 'https://mei.edu/backgrounder/western-sahara/' },
    ],
  },
  taiwan: {
    name: 'Taiwan',
    from: 1949,
    to: 2024,
    heldBy: 'The Republic of China, usually called Taiwan',
    claimedBy: "The Republic of China and the People's Republic of China",
    note: "The Republic of China's government moved to Taiwan in 1949. The People's Republic of China claims the island but has never governed it.",
    sources: [
      { title: 'Council on Foreign Relations', url: 'https://www.cfr.org/backgrounder/china-taiwan-relations-tension-us-policy-trump' },
    ],
  },
} satisfies Record<string, Dispute>
