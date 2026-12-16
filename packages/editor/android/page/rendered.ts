export function rendered(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}
