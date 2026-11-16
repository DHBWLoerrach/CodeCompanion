import {
  clearClozeBlank,
  createEmptyClozeSelection,
  formatClozeAnswer,
  getClozeBlankToken,
  hasClozeSelection,
  isClozeBlankCorrect,
  isClozeSelectionComplete,
  isClozeSelectionCorrect,
  shuffleClozeTokens,
  toggleClozeToken,
} from '@/lib/cloze';
import type { ClozeQuizQuestion } from '@shared/quiz-question';

const question: ClozeQuizQuestion = {
  id: 'q1',
  type: 'cloze',
  question: 'Complete the code.',
  codeParts: ['', ' total = 1 ', ' 2;'],
  solution: ['const', '+'],
  tokens: ['const', '+', 'var', '-'],
  explanation: 'Because',
  resultSentence: 'Solution',
  takeaway: 'Remember',
};

describe('client/lib/cloze', () => {
  it('starts with one empty entry per blank', () => {
    const selection = createEmptyClozeSelection(question);

    expect(selection).toEqual([null, null]);
    expect(hasClozeSelection(selection)).toBe(false);
    expect(isClozeSelectionComplete(selection)).toBe(false);
    expect(isClozeSelectionComplete([])).toBe(false);
  });

  it('fills the first empty blank and returns placed tokens to the bank', () => {
    let selection = toggleClozeToken([null, null], 2);
    expect(selection).toEqual([2, null]);

    selection = toggleClozeToken(selection, 1);
    expect(selection).toEqual([2, 1]);
    expect(isClozeSelectionComplete(selection)).toBe(true);

    selection = toggleClozeToken(selection, 2);
    expect(selection).toEqual([null, 1]);

    selection = toggleClozeToken(selection, 0);
    expect(selection).toEqual([0, 1]);
  });

  it('replaces the last blank when no blank is empty', () => {
    expect(toggleClozeToken([0, 1], 3)).toEqual([0, 3]);
    expect(toggleClozeToken([2], 0)).toEqual([0]);
  });

  it('clears a single blank', () => {
    expect(clearClozeBlank([0, 1], 0)).toEqual([null, 1]);
  });

  it('checks correctness per blank and for the whole selection', () => {
    expect(getClozeBlankToken(question, [2, null], 0)).toBe('var');
    expect(getClozeBlankToken(question, [2, null], 1)).toBeNull();
    expect(isClozeBlankCorrect(question, [2, 1], 0)).toBe(false);
    expect(isClozeBlankCorrect(question, [2, 1], 1)).toBe(true);
    expect(isClozeSelectionCorrect(question, [2, 1])).toBe(false);
    expect(isClozeSelectionCorrect(question, [0, 1])).toBe(true);
    expect(isClozeSelectionCorrect(question, [1, 0])).toBe(false);
  });

  it('treats duplicate tokens in the bank as interchangeable', () => {
    const duplicateQuestion: ClozeQuizQuestion = {
      ...question,
      solution: ['self', 'self'],
      tokens: ['self', 'self', 'this'],
    };

    expect(isClozeSelectionCorrect(duplicateQuestion, [1, 0])).toBe(true);
  });

  it('formats the solution as inline code', () => {
    expect(formatClozeAnswer(['const', '+'])).toBe('`const`, `+`');
    expect(formatClozeAnswer(['`'])).toBe('`');
  });

  it('shuffles the token bank without changing the solution', () => {
    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
    const shuffled = shuffleClozeTokens(question);
    randomSpy.mockRestore();

    expect(shuffled.solution).toEqual(question.solution);
    expect([...shuffled.tokens].sort()).toEqual([...question.tokens].sort());
    expect(shuffled.tokens).not.toEqual(question.tokens);
    expect(question.tokens).toEqual(['const', '+', 'var', '-']);
  });
});
