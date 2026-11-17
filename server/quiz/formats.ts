import type { QuizQuestionFormat } from '@shared/quiz-question';
import type { QuizDifficultyLevel } from '@shared/skill-level';
import type { MixedQuizTopicPlanItem } from './types';

// Share of a mixed-format quiz that is generated as cloze questions.
const CLOZE_QUESTION_SHARE = 0.4;

// Sampling generated cloze questions showed reliable results at beginner
// level only: at higher levels a noticeable share had a second valid
// completion (for example related types in overloads) or invalid code. Until
// such questions can be verified, mixed quizzes above this level stay
// choice-only.
export const CLOZE_MAX_MIXED_SKILL_LEVEL: QuizDifficultyLevel = 1;

export function resolveClozeQuestionCount(
  totalCount: number,
  formats: QuizQuestionFormat[],
  skillLevel: QuizDifficultyLevel
): number {
  if (!formats.includes('cloze')) {
    return 0;
  }

  // A client that accepts nothing but cloze questions gets them regardless
  // of level; it could not render the choice fallback.
  if (!formats.includes('choice')) {
    return totalCount;
  }

  if (skillLevel > CLOZE_MAX_MIXED_SKILL_LEVEL) {
    return 0;
  }

  return Math.min(
    totalCount - 1,
    Math.round(totalCount * CLOZE_QUESTION_SHARE)
  );
}

// Spreads the cloze questions evenly across the quiz instead of appending
// them as a block, so formats alternate within a session.
export function resolveClozePositions(
  totalCount: number,
  clozeCount: number
): Set<number> {
  const positions = new Set<number>();
  for (let index = 0; index < clozeCount; index += 1) {
    positions.add(Math.floor(((index + 1) * totalCount) / (clozeCount + 1)));
  }
  return positions;
}

export function interleaveByPositions<TChoice, TCloze>(
  choiceQuestions: TChoice[],
  clozeQuestions: TCloze[],
  clozePositions: Set<number>
): (TChoice | TCloze)[] {
  const totalCount = choiceQuestions.length + clozeQuestions.length;
  const merged: (TChoice | TCloze)[] = [];
  let choiceIndex = 0;
  let clozeIndex = 0;

  for (let position = 0; position < totalCount; position += 1) {
    const useCloze =
      clozeIndex < clozeQuestions.length &&
      (clozePositions.has(position) || choiceIndex >= choiceQuestions.length);

    if (useCloze) {
      merged.push(clozeQuestions[clozeIndex]);
      clozeIndex += 1;
    } else {
      merged.push(choiceQuestions[choiceIndex]);
      choiceIndex += 1;
    }
  }

  return merged;
}

function toTopicPlan(topicIds: string[]): MixedQuizTopicPlanItem[] {
  const counts = new Map<string, number>();
  for (const topicId of topicIds) {
    counts.set(topicId, (counts.get(topicId) ?? 0) + 1);
  }
  return Array.from(counts, ([topicId, questionCount]) => ({
    topicId,
    questionCount,
  }));
}

export function splitTopicPlanByFormat(
  topicPlan: MixedQuizTopicPlanItem[],
  clozePositions: Set<number>
): {
  choicePlan: MixedQuizTopicPlanItem[];
  clozePlan: MixedQuizTopicPlanItem[];
} {
  const slots = topicPlan.flatMap(({ topicId, questionCount }) =>
    Array.from({ length: questionCount }, () => topicId)
  );

  return {
    choicePlan: toTopicPlan(
      slots.filter((_, position) => !clozePositions.has(position))
    ),
    clozePlan: toTopicPlan(
      slots.filter((_, position) => clozePositions.has(position))
    ),
  };
}

// Shuffles questions only among positions of the same format, so the order
// varies while the planned spread of formats across the quiz stays intact.
export function shuffleWithinFormats<T extends { type?: string }>(
  questions: T[]
): T[] {
  const positionsByFormat = new Map<string, number[]>();
  questions.forEach((question, position) => {
    const format = question.type ?? 'choice';
    positionsByFormat.set(format, [
      ...(positionsByFormat.get(format) ?? []),
      position,
    ]);
  });

  const shuffled = [...questions];
  for (const positions of positionsByFormat.values()) {
    const targets = [...positions];
    for (let i = targets.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [targets[i], targets[j]] = [targets[j], targets[i]];
    }
    positions.forEach((position, index) => {
      shuffled[targets[index]] = questions[position];
    });
  }

  return shuffled;
}
