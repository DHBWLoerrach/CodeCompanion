import {
  clampQuizDifficultyLevel,
  type QuizDifficultyLevel,
} from '@shared/skill-level';
import { isValidTopicId } from '@shared/curriculum';
import {
  DEFAULT_PROGRAMMING_LANGUAGE_ID,
  SUPPORTED_PROGRAMMING_LANGUAGE_IDS,
  type ProgrammingLanguageId,
} from '@shared/programming-language';

import {
  DEFAULT_QUIZ_QUESTION_FORMATS,
  isQuizQuestionFormat,
  type QuizQuestionFormat,
} from '@shared/quiz-question';

type SupportedLanguage = 'en' | 'de';

// @visibleForTesting
export function toNumber(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toQuestionCount(value: unknown, fallback: number): number {
  if (value === undefined || value === null) {
    return fallback;
  }

  const parsed = toNumber(value, fallback);
  return Math.min(20, Math.max(1, Math.trunc(parsed)));
}

// Clients opt in to question formats they can render. Unknown entries are
// ignored so newer clients keep working against older servers and vice versa;
// without a usable entry the quiz falls back to choice questions only.
export function toQuestionFormats(value: unknown): QuizQuestionFormat[] {
  if (!Array.isArray(value)) {
    return DEFAULT_QUIZ_QUESTION_FORMATS;
  }

  const formats = [...new Set(value.filter(isQuizQuestionFormat))];
  return formats.length > 0 ? formats : DEFAULT_QUIZ_QUESTION_FORMATS;
}

export function toLanguage(value: unknown): SupportedLanguage | null {
  if (value === undefined || value === null) return 'en';
  return value === 'en' || value === 'de' ? value : null;
}

export function requireTopicId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) {
    return null;
  }

  return value;
}

export function toProgrammingLanguage(
  value: unknown
): ProgrammingLanguageId | null {
  if (value === undefined || value === null) {
    return DEFAULT_PROGRAMMING_LANGUAGE_ID;
  }

  if (
    typeof value === 'string' &&
    SUPPORTED_PROGRAMMING_LANGUAGE_IDS.includes(value as ProgrammingLanguageId)
  ) {
    return value as ProgrammingLanguageId;
  }
  return null;
}

export function toQuizDifficultyLevel(
  value: unknown,
  fallback: QuizDifficultyLevel = 1
): QuizDifficultyLevel {
  return clampQuizDifficultyLevel(value, fallback);
}

export function validateTopicIdForLanguage(
  topicId: string,
  languageId: ProgrammingLanguageId
): boolean {
  if (typeof topicId !== 'string' || topicId.length === 0) {
    return false;
  }

  return isValidTopicId(languageId, topicId);
}

export function validateTopicIdsForLanguage(
  topicIds: string[],
  languageId: ProgrammingLanguageId
): boolean {
  if (!Array.isArray(topicIds)) {
    return false;
  }

  return topicIds.every((topicId) =>
    validateTopicIdForLanguage(topicId, languageId)
  );
}
