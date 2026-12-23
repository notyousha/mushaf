/** A range of the recording that starts at byte `from`, as a range of the whole file. */
export function rangeFrom(from, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range ?? '')
  if (m && !m[1] && m[2]) return range // The last so many bytes are the same either way.
  return `bytes=${from + Number(m?.[1] || 0)}-${m?.[2] ? from + Number(m[2]) : ''}`
}

/** The file's own Content-Range, as the shorter recording's. */
export function answerFrom(from, contentRange) {
  const m = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(contentRange ?? '')
  return m && Number(m[1]) >= from ? `bytes ${m[1] - from}-${m[2] - from}/${m[3] - from}` : null
}
