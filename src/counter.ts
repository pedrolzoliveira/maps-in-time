/** The parts of GoatCounter's script that are used here. index.html loads it, unless the visitor blocks it. */
interface GoatCounter {
  /** Set on copies of the site, which aren't counted. */
  no_onload?: boolean
  /** Why this visitor isn't counted, or false. */
  filter?(): string | false
}

/**
 * Adds one to the number of GIFs made. Sent without GoatCounter's own function, which would add the address with the
 * chosen view, the screen size and the site that the visitor came from.
 */
export function countGif() {
  const { goatcounter } = window as { goatcounter?: GoatCounter }
  const address = document.querySelector<HTMLElement>('[data-goatcounter]')?.dataset.goatcounter
  if (!address || !goatcounter?.filter || goatcounter.no_onload || goatcounter.filter()) return
  // Without "ns" someone's second GIF in eight hours would not count. The random part keeps browsers from skipping it.
  const about = new URLSearchParams({ p: 'gif-made', t: 'GIF made', e: 'true', ns: 'true', rnd: Math.random().toString(36).slice(2, 7) })
  navigator.sendBeacon(`${address}?${about}`)
}
