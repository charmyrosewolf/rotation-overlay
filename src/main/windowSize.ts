// The window is as tall as its content, up to max. Junk (NaN, Infinity) gives undefined.
export function fitHeight(content: number, max: number): number | undefined {
  if (!Number.isFinite(content)) return undefined
  return Math.max(1, Math.min(content, max))
}

// Width is the user's to resize. At 150 % scaling getSize() reads 1 px over what was set, so
// re-reading it on every fit would creep; keep the known width unless it differs by more than 1.
export function nextWidth(known: number, now: number): number {
  return Math.abs(now - known) > 1 ? now : known
}
