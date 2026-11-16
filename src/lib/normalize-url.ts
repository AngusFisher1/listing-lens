// Params that carry tracking/session noise — strip them before using a URL as a session key.
const STRIP_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'refId', 'trackingId', 'trk', 'trkInfo', 'src', 'ref',
  'gio_link_id', 'gioLinkId',
])

export function normalizeUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return raw
  }

  for (const key of [...url.searchParams.keys()]) {
    if (STRIP_PARAMS.has(key)) {
      url.searchParams.delete(key)
    }
  }

  url.hash = ''
  return url.toString()
}
