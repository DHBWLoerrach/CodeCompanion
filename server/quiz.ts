import type { QuizDifficultyLevel } from '@shared/skill-level';
import {
  DEFAULT_QUIZ_QUESTION_FORMATS,
  type ChoiceQuizQuestion,
  type QuizQuestion,
  type QuizQuestionFormat,
} from '@shared/quiz-question';
import type { ProgrammingLanguageId } from '@shared/programming-language';
import { resolveLanguageContext } from './quiz/context';
import {
  interleaveByPositions,
  resolveClozePositions,
  resolveClozeQuestionCount,
  splitTopicPlanByFormat,
} from './quiz/formats';
import {
  requestClozeQuestionBatch,
  requestMixedClozeQuestionBatch,
  requestMixedQuizQuestionBatch,
  requestQuizQuestionBatch,
} from './quiz/request-batches';
import { addStableIds } from './quiz/stable-ids';
import type { MixedQuizTopicPlanItem } from './quiz/types';

export function generateQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicId: string,
  count?: number,
  language?: string,
  skillLevel?: QuizDifficultyLevel
): Promise<ChoiceQuizQuestion[]>;
export function generateQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicId: string,
  count: number,
  language: string,
  skillLevel: QuizDifficultyLevel,
  formats: QuizQuestionFormat[]
): Promise<QuizQuestion[]>;
export async function generateQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicId: string,
  count: number = 5,
  language: string = 'en',
  skillLevel: QuizDifficultyLevel = 1,
  formats: QuizQuestionFormat[] = DEFAULT_QUIZ_QUESTION_FORMATS
): Promise<QuizQuestion[]> {
  const { topicDescription, programmingLanguageName, contextExclusion } =
    resolveLanguageContext(programmingLanguage, topicId);
  const clozeCount = resolveClozeQuestionCount(count, formats, skillLevel);
  const choiceCount = count - clozeCount;
  const batchParams = {
    programmingLanguageName,
    topicDescription,
    contextExclusion,
    language,
    skillLevel,
  };

  // The formats use separate prompts and response schemas, so they are
  // requested in parallel and merged afterwards.
  const [choiceQuestions, clozeQuestions] = await Promise.all([
    choiceCount > 0
      ? requestQuizQuestionBatch({ ...batchParams, count: choiceCount })
      : [],
    clozeCount > 0
      ? requestClozeQuestionBatch({ ...batchParams, count: clozeCount })
      : [],
  ]);

  return addStableIds(
    programmingLanguage,
    interleaveByPositions(
      choiceQuestions,
      clozeQuestions,
      resolveClozePositions(count, clozeCount)
    ),
    () => topicId
  );
}

export function generateMixedQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicPlan: MixedQuizTopicPlanItem[],
  language?: string,
  skillLevel?: QuizDifficultyLevel
): Promise<ChoiceQuizQuestion[]>;
export function generateMixedQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicPlan: MixedQuizTopicPlanItem[],
  language: string,
  skillLevel: QuizDifficultyLevel,
  formats: QuizQuestionFormat[]
): Promise<QuizQuestion[]>;
export async function generateMixedQuizQuestions(
  programmingLanguage: ProgrammingLanguageId,
  topicPlan: MixedQuizTopicPlanItem[],
  language: string = 'en',
  skillLevel: QuizDifficultyLevel = 1,
  formats: QuizQuestionFormat[] = DEFAULT_QUIZ_QUESTION_FORMATS
): Promise<QuizQuestion[]> {
  if (topicPlan.length === 0) {
    return [];
  }

  const uniqueTopicIds = new Set(topicPlan.map((item) => item.topicId));
  if (uniqueTopicIds.size !== topicPlan.length) {
    throw new Error('Mixed topic plan contains duplicate topicIds');
  }

  const totalCount = topicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );
  const clozePositions = resolveClozePositions(
    totalCount,
    resolveClozeQuestionCount(totalCount, formats, skillLevel)
  );
  const { choicePlan, clozePlan } = splitTopicPlanByFormat(
    topicPlan,
    clozePositions
  );
  const batchParams = { programmingLanguage, language, skillLevel };

  const [choiceQuestions, clozeQuestions] = await Promise.all([
    choicePlan.length > 0
      ? requestMixedQuizQuestionBatch({ ...batchParams, topicPlan: choicePlan })
      : [],
    clozePlan.length > 0
      ? requestMixedClozeQuestionBatch({ ...batchParams, topicPlan: clozePlan })
      : [],
  ]);

  return addStableIds(
    programmingLanguage,
    interleaveByPositions(choiceQuestions, clozeQuestions, clozePositions),
    (question) => question.topicId
  );
}
