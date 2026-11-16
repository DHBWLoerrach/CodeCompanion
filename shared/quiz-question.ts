export const QUIZ_QUESTION_FORMATS = ['choice', 'cloze'] as const;

export type QuizQuestionFormat = (typeof QUIZ_QUESTION_FORMATS)[number];

export const DEFAULT_QUIZ_QUESTION_FORMATS: QuizQuestionFormat[] = ['choice'];

interface QuizQuestionBase {
  id: string;
  topicId?: string;
  question: string;
  explanation: string;
  resultSentence: string;
  takeaway: string;
  commonMistake?: string;
}

// `type` stays optional so responses from servers that predate question
// formats are still valid choice questions.
export interface ChoiceQuizQuestion extends QuizQuestionBase {
  type?: 'choice';
  code?: string;
  options: string[];
  correctIndex: number;
}

// Fill-in-the-blank code: `codeParts` are the code fragments around the
// blanks (always one more part than blanks), `solution` holds the token for
// each blank in order, and `tokens` is the bank the learner picks from
// (solution tokens plus distractors).
export interface ClozeQuizQuestion extends QuizQuestionBase {
  type: 'cloze';
  codeParts: string[];
  solution: string[];
  tokens: string[];
}

export type QuizQuestion = ChoiceQuizQuestion | ClozeQuizQuestion;

export function isClozeQuizQuestion(
  question: QuizQuestion
): question is ClozeQuizQuestion {
  return question.type === 'cloze';
}

export function isQuizQuestionFormat(
  value: unknown
): value is QuizQuestionFormat {
  return (
    typeof value === 'string' &&
    (QUIZ_QUESTION_FORMATS as readonly string[]).includes(value)
  );
}
