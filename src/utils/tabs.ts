/**
 * Tab and board utility functions.
 */

/**
 * Calculates the next default board title using the "lowest unused positive integer" algorithm.
 * Inspects all existing tab titles matching /^Board\s+(\d+)$/i, finds the smallest integer >= 1
 * not currently present, and returns `Board <n>`.
 */
export function getNextBoardTitle(existingTabs: { title: string }[]): string {
  const usedNumbers = new Set<number>();

  for (const tab of existingTabs) {
    const match = tab.title.trim().match(/^Board\s+(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > 0) {
        usedNumbers.add(num);
      }
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate)) {
    candidate++;
  }

  return `Board ${candidate}`;
}
