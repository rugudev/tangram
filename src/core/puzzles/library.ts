import {
  DIFFICULTIES,
  type CompiledPuzzle,
  type CompletionMap,
  type DifficultyProgress,
  type ProgressSummary,
  type PuzzleFilterCriteria,
} from './types';

export function computeProgressSummary(
  puzzles: readonly CompiledPuzzle[],
  completions: CompletionMap,
): ProgressSummary {
  const byDifficulty: DifficultyProgress[] = DIFFICULTIES.map((difficulty) => {
    const group = puzzles.filter((p) => p.difficulty === difficulty);
    const solved = group.filter((p) => Boolean(completions[p.id])).length;
    return { difficulty, solved, total: group.length };
  });

  const totalPuzzles = puzzles.length;
  const totalSolved = byDifficulty.reduce((sum, item) => sum + item.solved, 0);
  const completionRatio = totalPuzzles === 0 ? 0 : totalSolved / totalPuzzles;

  return {
    totalSolved,
    totalPuzzles,
    completionRatio,
    byDifficulty,
  };
}

export function filterPuzzles(
  puzzles: readonly CompiledPuzzle[],
  criteria: PuzzleFilterCriteria,
  completions: CompletionMap,
): readonly CompiledPuzzle[] {
  const fold = (value: string) =>
    criteria.locale ? value.toLocaleLowerCase(criteria.locale) : value.toLowerCase();
  const normalizedQuery = fold(criteria.query.trim());

  const filtered = puzzles.filter((puzzle) => {
    if (criteria.difficulty !== 'all' && puzzle.difficulty !== criteria.difficulty) {
      return false;
    }

    const isSolved = Boolean(completions[puzzle.id]);
    if (criteria.completion === 'solved' && !isSolved) return false;
    if (criteria.completion === 'unsolved' && isSolved) return false;

    if (normalizedQuery.length > 0) {
      const extraText = criteria.getLocalizedSearchText?.(puzzle) ?? '';
      const haystack = fold(
        `${puzzle.code} ${puzzle.name} ${puzzle.id} ${puzzle.description} ${extraText} ${puzzle.difficultyRating.toFixed(1)}`,
      );
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  if (criteria.sortBy === 'difficulty') {
    return [...filtered].sort((a, b) => {
      const diff = a.difficultyRating - b.difficultyRating;
      return diff !== 0 ? diff : a.code.localeCompare(b.code);
    });
  }

  if (criteria.sortBy === 'code') {
    return [...filtered].sort((a, b) => a.code.localeCompare(b.code));
  }

  return filtered;
}
