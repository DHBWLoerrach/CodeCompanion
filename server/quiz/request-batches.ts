import type { QuizDifficultyLevel } from '@shared/skill-level';
import type { ProgrammingLanguageId } from '@shared/programming-language';
import { DEFAULT_OPENAI_MODEL } from '@shared/openai-model';
import {
  resolveProgrammingLanguageContext,
  resolveTopicDescription,
} from './context';
import { parseClozeQuestions, parseMixedClozeQuestions } from './cloze';
import { quizMaxOutputTokens, requestQuizResponseText } from './openai';
import {
  parseAndNormalizeQuizQuestions,
  validateStructuredMixedQuizQuestions,
  validateStructuredQuizQuestions,
} from './questions';
import {
  buildMixedClozeQuizResponseFormat,
  buildMixedQuizResponseFormat,
  CLOZE_QUIZ_RESPONSE_FORMAT,
  QUIZ_RESPONSE_FORMAT,
} from './response-format';
import {
  buildClozeQuizPrompt,
  buildMixedClozeQuizPrompt,
  buildMixedQuizInstructions,
  buildMixedQuizPrompt,
  buildQuizInstructions,
  buildQuizPrompt,
} from './prompts';
import type {
  GeneratedClozeQuestion,
  GeneratedMixedClozeQuestion,
  GeneratedMixedQuizQuestion,
  GeneratedQuizQuestion,
  MixedQuizTopicPlanItem,
} from './types';

const LOW_REASONING = { effort: 'low' } as const;

// With the model's default reasoning effort, intermediate and advanced choice
// batches took 25-46s and regularly exceeded the OpenAI request timeout or
// used up max_output_tokens on reasoning alone. Low effort keeps them at
// 16-24s. Beginner batches stay on the default effort, where it is fast
// enough.
function resolveChoiceReasoning(skillLevel: QuizDifficultyLevel) {
  return skillLevel > 1 ? { reasoning: LOW_REASONING } : {};
}

// Cloze questions are correct by construction (the solution is punched out of
// working code), so they use low effort at every level.
const CLOZE_REASONING = { reasoning: LOW_REASONING };

export async function requestQuizQuestionBatch({
  programmingLanguageName,
  topicDescription,
  contextExclusion,
  count,
  language,
  skillLevel,
}: {
  programmingLanguageName: string;
  topicDescription: string;
  contextExclusion: string;
  count: number;
  language: string;
  skillLevel: QuizDifficultyLevel;
}): Promise<GeneratedQuizQuestion[]> {
  const content = await requestQuizResponseText({
    model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
    instructions: buildQuizInstructions(programmingLanguageName, language),
    input: buildQuizPrompt({
      programmingLanguageName,
      topicDescription,
      contextExclusion,
      count,
      language,
      skillLevel,
    }),
    text: QUIZ_RESPONSE_FORMAT,
    ...resolveChoiceReasoning(skillLevel),
    max_output_tokens: quizMaxOutputTokens(count),
  });

  return parseAndNormalizeQuizQuestions(content, (questions) =>
    validateStructuredQuizQuestions(questions, count)
  );
}

export async function requestMixedQuizQuestionBatch({
  programmingLanguage,
  topicPlan,
  language,
  skillLevel,
}: {
  programmingLanguage: ProgrammingLanguageId;
  topicPlan: MixedQuizTopicPlanItem[];
  language: string;
  skillLevel: QuizDifficultyLevel;
}): Promise<GeneratedMixedQuizQuestion[]> {
  const { programmingLanguageName, contextExclusion } =
    resolveProgrammingLanguageContext(programmingLanguage);
  const totalCount = topicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );
  const resolvedTopicPlan = topicPlan.map(({ topicId, questionCount }) => ({
    topicId,
    questionCount,
    topicDescription: resolveTopicDescription(
      programmingLanguage,
      programmingLanguageName,
      topicId
    ),
  }));

  const content = await requestQuizResponseText({
    model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
    instructions: buildMixedQuizInstructions(programmingLanguageName, language),
    input: buildMixedQuizPrompt({
      programmingLanguageName,
      contextExclusion,
      language,
      skillLevel,
      resolvedTopicPlan,
    }),
    text: buildMixedQuizResponseFormat(topicPlan.map((item) => item.topicId)),
    ...resolveChoiceReasoning(skillLevel),
    max_output_tokens: quizMaxOutputTokens(totalCount),
  });

  return parseAndNormalizeQuizQuestions(content, (questions) =>
    validateStructuredMixedQuizQuestions(questions, topicPlan)
  );
}

export async function requestClozeQuestionBatch({
  programmingLanguageName,
  topicDescription,
  contextExclusion,
  count,
  language,
  skillLevel,
}: {
  programmingLanguageName: string;
  topicDescription: string;
  contextExclusion: string;
  count: number;
  language: string;
  skillLevel: QuizDifficultyLevel;
}): Promise<GeneratedClozeQuestion[]> {
  const content = await requestQuizResponseText({
    model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
    instructions: buildQuizInstructions(programmingLanguageName, language),
    input: buildClozeQuizPrompt({
      programmingLanguageName,
      topicDescription,
      contextExclusion,
      count,
      language,
      skillLevel,
    }),
    text: CLOZE_QUIZ_RESPONSE_FORMAT,
    ...CLOZE_REASONING,
    max_output_tokens: quizMaxOutputTokens(count),
  });

  return parseClozeQuestions(content, count);
}

export async function requestMixedClozeQuestionBatch({
  programmingLanguage,
  topicPlan,
  language,
  skillLevel,
}: {
  programmingLanguage: ProgrammingLanguageId;
  topicPlan: MixedQuizTopicPlanItem[];
  language: string;
  skillLevel: QuizDifficultyLevel;
}): Promise<GeneratedMixedClozeQuestion[]> {
  const { programmingLanguageName, contextExclusion } =
    resolveProgrammingLanguageContext(programmingLanguage);
  const totalCount = topicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );
  const resolvedTopicPlan = topicPlan.map(({ topicId, questionCount }) => ({
    topicId,
    questionCount,
    topicDescription: resolveTopicDescription(
      programmingLanguage,
      programmingLanguageName,
      topicId
    ),
  }));

  const content = await requestQuizResponseText({
    model: process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL,
    instructions: buildMixedQuizInstructions(programmingLanguageName, language),
    input: buildMixedClozeQuizPrompt({
      programmingLanguageName,
      contextExclusion,
      language,
      skillLevel,
      resolvedTopicPlan,
    }),
    text: buildMixedClozeQuizResponseFormat(
      topicPlan.map((item) => item.topicId)
    ),
    ...CLOZE_REASONING,
    max_output_tokens: quizMaxOutputTokens(totalCount),
  });

  return parseMixedClozeQuestions(content, topicPlan);
}
