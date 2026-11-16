import type { ClozeQuizQuestion } from '@shared/quiz-question';

// One entry per blank: the index of the chosen token in the question's token
// bank, or null while the blank is still empty.
export type ClozeSelection = (number | null)[];

export function createEmptyClozeSelection(
  question: ClozeQuizQuestion
): ClozeSelection {
  return question.solution.map(() => null);
}

export function isClozeSelectionComplete(selection: ClozeSelection): boolean {
  return selection.length > 0 && selection.every((entry) => entry !== null);
}

export function hasClozeSelection(selection: ClozeSelection): boolean {
  return selection.some((entry) => entry !== null);
}

// Tapping a token in the bank: a token that is already placed goes back to
// the bank, otherwise it fills the first empty blank. With no empty blank
// left it replaces the last one, so a single-blank question behaves like a
// radio group.
export function toggleClozeToken(
  selection: ClozeSelection,
  tokenIndex: number
): ClozeSelection {
  const placedAt = selection.indexOf(tokenIndex);
  if (placedAt >= 0) {
    return selection.map((entry, index) => (index === placedAt ? null : entry));
  }

  const firstEmpty = selection.indexOf(null);
  const target = firstEmpty >= 0 ? firstEmpty : selection.length - 1;
  return selection.map((entry, index) =>
    index === target ? tokenIndex : entry
  );
}

export function clearClozeBlank(
  selection: ClozeSelection,
  blankIndex: number
): ClozeSelection {
  return selection.map((entry, index) => (index === blankIndex ? null : entry));
}

export function getClozeBlankToken(
  question: ClozeQuizQuestion,
  selection: ClozeSelection,
  blankIndex: number
): string | null {
  const tokenIndex = selection[blankIndex];
  return tokenIndex === null || tokenIndex === undefined
    ? null
    : (question.tokens[tokenIndex] ?? null);
}

// Compares token text instead of bank positions, so duplicate tokens in the
// bank are interchangeable.
export function isClozeBlankCorrect(
  question: ClozeQuizQuestion,
  selection: ClozeSelection,
  blankIndex: number
): boolean {
  return (
    getClozeBlankToken(question, selection, blankIndex) ===
    question.solution[blankIndex]
  );
}

export function isClozeSelectionCorrect(
  question: ClozeQuizQuestion,
  selection: ClozeSelection
): boolean {
  return question.solution.every((_, blankIndex) =>
    isClozeBlankCorrect(question, selection, blankIndex)
  );
}

export function formatClozeAnswer(solution: string[]): string {
  return solution
    .map((token) => (token.includes('`') ? token : `\`${token}\``))
    .join(', ');
}

export function shuffleClozeTokens(
  question: ClozeQuizQuestion
): ClozeQuizQuestion {
  const tokens = [...question.tokens];
  for (let i = tokens.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
  }
  return { ...question, tokens };
}
