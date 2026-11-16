// The strict wire schema always includes commonMistake as a string because
// OpenAI structured outputs require all declared properties when
// additionalProperties is false. An empty string means "not applicable" and
// is collapsed back to the optional QuizQuestion.commonMistake field during
// validation.
export const QUIZ_RESPONSE_FORMAT = {
  format: {
    type: 'json_schema',
    name: 'quiz_questions',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              code: { type: ['string', 'null'] },
              options: {
                type: 'array',
                items: { type: 'string' },
              },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              resultSentence: { type: 'string' },
              takeaway: { type: 'string' },
              commonMistake: { type: 'string' },
            },
            required: [
              'question',
              'code',
              'options',
              'correctAnswer',
              'explanation',
              'resultSentence',
              'takeaway',
              'commonMistake',
            ],
            additionalProperties: false,
          },
        },
      },
      required: ['questions'],
      additionalProperties: false,
    },
  },
} as const;

export function buildMixedQuizResponseFormat(topicIds: string[]) {
  return {
    format: {
      type: 'json_schema',
      name: 'mixed_quiz_questions',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                topicId: {
                  type: 'string',
                  enum: topicIds,
                },
                question: { type: 'string' },
                code: { type: ['string', 'null'] },
                options: {
                  type: 'array',
                  items: { type: 'string' },
                },
                correctAnswer: { type: 'string' },
                explanation: { type: 'string' },
                resultSentence: { type: 'string' },
                takeaway: { type: 'string' },
                commonMistake: { type: 'string' },
              },
              required: [
                'topicId',
                'question',
                'code',
                'options',
                'correctAnswer',
                'explanation',
                'resultSentence',
                'takeaway',
                'commonMistake',
              ],
              additionalProperties: false,
            },
          },
        },
        required: ['questions'],
        additionalProperties: false,
      },
    },
  };
}

// Cloze questions carry the solution inside `code` as marked tokens (see
// CLOZE_BLANK_OPEN / CLOZE_BLANK_CLOSE), so the wire schema only needs the
// distractors in addition to the shared explanation fields.
function buildClozeQuizResponseFormat(name: string, topicIds?: string[]) {
  const fields = [
    'question',
    'code',
    'distractors',
    'explanation',
    'resultSentence',
    'takeaway',
    'commonMistake',
  ];

  return {
    format: {
      type: 'json_schema',
      name,
      strict: true,
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ...(topicIds
                  ? { topicId: { type: 'string', enum: topicIds } }
                  : {}),
                question: { type: 'string' },
                code: { type: 'string' },
                distractors: {
                  type: 'array',
                  items: { type: 'string' },
                },
                explanation: { type: 'string' },
                resultSentence: { type: 'string' },
                takeaway: { type: 'string' },
                commonMistake: { type: 'string' },
              },
              required: topicIds ? ['topicId', ...fields] : fields,
              additionalProperties: false,
            },
          },
        },
        required: ['questions'],
        additionalProperties: false,
      },
    },
  };
}

export const CLOZE_QUIZ_RESPONSE_FORMAT = buildClozeQuizResponseFormat(
  'cloze_quiz_questions'
);

export function buildMixedClozeQuizResponseFormat(topicIds: string[]) {
  return buildClozeQuizResponseFormat('mixed_cloze_quiz_questions', topicIds);
}
