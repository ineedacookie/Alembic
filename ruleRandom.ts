export function randomIndex(length: number): number {
  const range = 2 ** 32;
  if (!Number.isInteger(length) || length < 1 || length > range) {
    throw new RangeError('Random index requires a positive 32-bit range.');
  }
  const sample = new Uint32Array(1);
  const limit = range - (range % length);
  do {
    globalThis.crypto.getRandomValues(sample);
  } while (sample[0] >= limit);
  return sample[0] % length;
}

export function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = randomIndex(index + 1);
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}
