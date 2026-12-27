export function create<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

export function externalLink(text: string, url: string) {
  const link = create('a', '', text)
  link.href = url
  link.target = '_blank'
  link.rel = 'noreferrer'
  return link
}
