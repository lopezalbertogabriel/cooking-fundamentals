// Fisher-Yates shuffle. Returns a new array; the input is not mutated.
//
// Math.random is fine here — these shuffles are pure UX (avoid memorising
// by position) and don't carry security implications.

export function shuffle<T>(input: readonly T[]): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Returns a permutation of [0, 1, …, n-1]. Useful when the caller needs
// to translate between original indices and shuffled positions (e.g.,
// keeping `correct_index` correct after option shuffling).
export function shuffleIndices(n: number): number[] {
  return shuffle(Array.from({ length: n }, (_, i) => i));
}
