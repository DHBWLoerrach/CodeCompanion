import {
  normalizeQuestionText,
  parseQuestions,
  throwQuizValidationError,
  validateQuizExplanationFields,
} from './questions';
import type {
  GeneratedClozeQuestion,
  GeneratedMixedClozeQuestion,
  MixedQuizTopicPlanItem,
  StructuredClozeQuestionWireCandidate,
} from './types';

// The model returns complete, correct code and wraps the tokens to blank out
// in these markers. The server punches the blanks out itself, so the solution
// is correct by construction instead of being a separate model claim.
export const CLOZE_BLANK_OPEN = '⟦';
export const CLOZE_BLANK_CLOSE = '⟧';
export const CLOZE_MIN_BLANKS = 1;
export const CLOZE_MAX_BLANKS = 3;
export const CLOZE_MIN_DISTRACTORS = 2;
export const CLOZE_MAX_DISTRACTORS = 4;
export const CLOZE_MAX_TOKEN_LENGTH = 30;

const CLOZE_BLANK_PATTERN = new RegExp(
  `${CLOZE_BLANK_OPEN}([^${CLOZE_BLANK_OPEN}${CLOZE_BLANK_CLOSE}]*)${CLOZE_BLANK_CLOSE}`,
  'g'
);

// Cloze code is never rewritten beyond line-ending and trailing-whitespace
// cleanup: a literal "\n" may be an escape inside a string literal, and the
// server cannot tell that apart from a model escaping mistake.
function normalizeClozeCode(code: string): string {
  return code
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

function isValidClozeToken(token: string): boolean {
  return (
    token.length > 0 &&
    token.length <= CLOZE_MAX_TOKEN_LENGTH &&
    token === token.trim() &&
    !/[\r\n]/.test(token)
  );
}

function splitClozeCode(
  code: string,
  index: number
): { codeParts: string[]; solution: string[] } {
  const codeParts: string[] = [];
  const solution: string[] = [];
  let cursor = 0;

  for (const match of code.matchAll(CLOZE_BLANK_PATTERN)) {
    codeParts.push(code.slice(cursor, match.index));
    solution.push(match[1]);
    cursor = match.index + match[0].length;
  }
  codeParts.push(code.slice(cursor));

  if (
    codeParts.some(
      (part) =>
        part.includes(CLOZE_BLANK_OPEN) || part.includes(CLOZE_BLANK_CLOSE)
    )
  ) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: code contains unbalanced blank markers`
    );
  }

  if (
    solution.length < CLOZE_MIN_BLANKS ||
    solution.length > CLOZE_MAX_BLANKS
  ) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: expected ${CLOZE_MIN_BLANKS}-${CLOZE_MAX_BLANKS} blanks, found ${solution.length}`
    );
  }

  if (!solution.every(isValidClozeToken)) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: blank tokens must be short single-line tokens without surrounding whitespace`
    );
  }

  return { codeParts, solution };
}

function validateClozeDistractors(
  rawDistractors: unknown,
  solution: string[],
  index: number
): string[] {
  if (!Array.isArray(rawDistractors)) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: distractors must be an array`
    );
  }

  if (rawDistractors.some((distractor) => typeof distractor !== 'string')) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: distractors must be strings`
    );
  }

  const distractors = (rawDistractors as string[]).map((distractor) =>
    distractor.trim()
  );

  if (
    distractors.length < CLOZE_MIN_DISTRACTORS ||
    distractors.length > CLOZE_MAX_DISTRACTORS
  ) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: expected ${CLOZE_MIN_DISTRACTORS}-${CLOZE_MAX_DISTRACTORS} distractors, found ${distractors.length}`
    );
  }

  if (!distractors.every(isValidClozeToken)) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: distractors must be short single-line tokens`
    );
  }

  // Tokens are compared case-sensitively on purpose: `String` and `string`
  // are different tokens in most languages.
  if (new Set(distractors).size !== distractors.length) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: distractors contain duplicates`
    );
  }

  if (distractors.some((distractor) => solution.includes(distractor))) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: distractors must not equal a blank token`
    );
  }

  return distractors;
}

function validateStructuredClozeQuestion(
  rawQuestion: unknown,
  index: number
): GeneratedClozeQuestion {
  const question = rawQuestion as StructuredClozeQuestionWireCandidate | null;

  if (!question || typeof question !== 'object') {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: question must be an object`
    );
  }

  if (typeof question.question !== 'string') {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: question text must be a string`
    );
  }

  const questionText = normalizeQuestionText(question.question);
  if (!questionText) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: question text is empty`
    );
  }

  if (typeof question.code !== 'string') {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: code must be a string`
    );
  }

  const code = normalizeClozeCode(question.code);

  // The prompt asks for multi-line snippets. Single-line code is rejected
  // instead of repaired, because it is either too thin for a cloze question
  // or multi-line code whose line breaks arrived as literal "\n" text.
  if (!code.includes('\n')) {
    throwQuizValidationError(
      `Invalid cloze question at index ${index}: code must span multiple lines`
    );
  }

  const { codeParts, solution } = splitClozeCode(code, index);
  const distractors = validateClozeDistractors(
    question.distractors,
    solution,
    index
  );
  const explanationFields = validateQuizExplanationFields(question, index);

  return {
    type: 'cloze',
    question: questionText,
    codeParts,
    solution,
    tokens: [...solution, ...distractors],
    ...explanationFields,
  };
}

function validateStructuredClozeQuestions(
  questions: unknown[],
  expectedCount: number
): GeneratedClozeQuestion[] {
  if (questions.length !== expectedCount) {
    throwQuizValidationError(
      `OpenAI returned ${questions.length} cloze questions, expected ${expectedCount}`
    );
  }

  return questions.map((question, index) =>
    validateStructuredClozeQuestion(question, index)
  );
}

function validateStructuredMixedClozeQuestions(
  questions: unknown[],
  topicPlan: MixedQuizTopicPlanItem[]
): GeneratedMixedClozeQuestion[] {
  const expectedCount = topicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );

  if (questions.length !== expectedCount) {
    throwQuizValidationError(
      `OpenAI returned ${questions.length} cloze questions, expected ${expectedCount}`
    );
  }

  const allowedTopicIds = topicPlan.map((item) => item.topicId);
  const actualCounts = new Map(topicPlan.map((item) => [item.topicId, 0]));

  const validatedQuestions = questions.map((rawQuestion, index) => {
    const topicId = (rawQuestion as StructuredClozeQuestionWireCandidate | null)
      ?.topicId;

    if (typeof topicId !== 'string' || !actualCounts.has(topicId)) {
      throwQuizValidationError(
        `Invalid mixed cloze question at index ${index}: topicId must be one of ${allowedTopicIds.join(', ')}`
      );
    }

    actualCounts.set(topicId, (actualCounts.get(topicId) ?? 0) + 1);

    return {
      topicId,
      ...validateStructuredClozeQuestion(rawQuestion, index),
    };
  });

  for (const { topicId, questionCount } of topicPlan) {
    const actualCount = actualCounts.get(topicId) ?? 0;
    if (actualCount !== questionCount) {
      throwQuizValidationError(
        `OpenAI returned ${actualCount} cloze questions for topic '${topicId}', expected ${questionCount}`
      );
    }
  }

  return validatedQuestions;
}

export function parseClozeQuestions(
  content: string,
  expectedCount: number
): GeneratedClozeQuestion[] {
  return validateStructuredClozeQuestions(
    parseQuestions(content),
    expectedCount
  );
}

export function parseMixedClozeQuestions(
  content: string,
  topicPlan: MixedQuizTopicPlanItem[]
): GeneratedMixedClozeQuestion[] {
  return validateStructuredMixedClozeQuestions(
    parseQuestions(content),
    topicPlan
  );
}
