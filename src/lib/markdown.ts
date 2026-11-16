/** Minimal markdown → HTML for Claude chat responses. */
export function renderMarkdown(text: string): string {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const inline = (s: string): string =>
    escape(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/_(.+?)_/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')

  const codeBlocks: string[] = []
  const ph = (i: number) => `\x00${i}\x00`

  let t = text.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, code) => {
    const i = codeBlocks.push(`<pre><code>${escape(code.trimEnd())}</code></pre>`) - 1
    return ph(i)
  })

  const lines = t.split('\n')
  const out: string[] = []
  let inUl = false
  let inOl = false

  const closeList = () => {
    if (inUl) { out.push('</ul>'); inUl = false }
    if (inOl) { out.push('</ol>'); inOl = false }
  }

  for (const raw of lines) {
    if (/^\x00\d+\x00$/.test(raw.trim())) { closeList(); out.push(raw.trim()); continue }

    const hm = raw.match(/^(#{1,3}) (.+)/)
    if (hm) {
      closeList()
      const lvl = Math.min(hm[1].length + 2, 6)
      out.push(`<h${lvl}>${inline(hm[2])}</h${lvl}>`)
      continue
    }

    const ulm = raw.match(/^[-*] (.+)/)
    if (ulm) {
      if (inOl) { out.push('</ol>'); inOl = false }
      if (!inUl) { out.push('<ul>'); inUl = true }
      out.push(`<li>${inline(ulm[1])}</li>`)
      continue
    }

    const olm = raw.match(/^\d+\. (.+)/)
    if (olm) {
      if (inUl) { out.push('</ul>'); inUl = false }
      if (!inOl) { out.push('<ol>'); inOl = true }
      out.push(`<li>${inline(olm[1])}</li>`)
      continue
    }

    closeList()
    if (raw.trim() === '') { out.push('<br>'); continue }
    out.push(`<p>${inline(raw)}</p>`)
  }
  closeList()

  return out.join('').replace(/\x00(\d+)\x00/g, (_, i) => codeBlocks[Number(i)])
}
