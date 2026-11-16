import type {
  ChoiceQuizQuestion,
  ClozeQuizQuestion,
} from '@shared/quiz-question';

export type GeneratedQuizQuestion = Omit<ChoiceQuizQuestion, 'id' | 'code'> & {
  code?: string;
};

export type GeneratedClozeQuestion = Omit<ClozeQuizQuestion, 'id'>;

export type GeneratedMixedClozeQuestion = GeneratedClozeQuestion & {
  topicId: string;
};

export type GeneratedMixedQuizQuestion = GeneratedQuizQuestion & {
  topicId: string;
};

export type StructuredQuizQuestion = Omit<GeneratedQuizQuestion, 'code'> & {
  code: string | null;
};

export type StructuredMixedQuizQuestion = Omit<
  GeneratedMixedQuizQuestion,
  'code'
> & {
  code: string | null;
};

export type MixedQuizTopicPlanItem = {
  topicId: string;
  questionCount: number;
};

export type StructuredQuizQuestionWireCandidate = {
  topicId?: unknown;
  question?: unknown;
  code?: unknown;
  options?: unknown;
  correctAnswer?: unknown;
  explanation?: unknown;
  resultSentence?: unknown;
  takeaway?: unknown;
  commonMistake?: unknown;
};

export type StructuredClozeQuestionWireCandidate = {
  topicId?: unknown;
  question?: unknown;
  code?: unknown;
  distractors?: unknown;
  explanation?: unknown;
  resultSentence?: unknown;
  takeaway?: unknown;
  commonMistake?: unknown;
};

export type StructuredQuizQuestionFields = {
  question: string;
  code: string | null;
  options: string[];
  correctIndex: number;
  explanation: string;
  resultSentence: string;
  takeaway: string;
  commonMistake?: string;
};

export type ProgrammingLanguageContext = {
  programmingLanguageName: string;
  contextExclusion: string;
};
