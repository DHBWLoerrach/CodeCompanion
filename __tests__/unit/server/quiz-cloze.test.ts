import {
  generateMixedQuizQuestions,
  generateQuizQuestions,
} from '@server/quiz';
import { QuizValidationError } from '@server/quiz/errors';
import {
  interleaveByPositions,
  resolveClozePositions,
  resolveClozeQuestionCount,
  shuffleWithinFormats,
  splitTopicPlanByFormat,
} from '@server/quiz/formats';
import { isClozeQuizQuestion } from '@shared/quiz-question';

function mockOpenAIResponse(questions: unknown[]): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ output_text: JSON.stringify({ questions }) }),
  } as Response;
}

function mockDigest(input: BufferSource): Promise<ArrayBuffer> {
  const source = new Uint8Array(input as ArrayBuffer);
  const output = new Uint8Array(32);
  for (let i = 0; i < output.length; i += 1) {
    output[i] = ((source[i % source.length] ?? 0) + i * 13) % 256;
  }
  return Promise.resolve(output.buffer);
}

function buildChoiceWireQuestion(overrides: Record<string, unknown> = {}) {
  return {
    question: 'Q?',
    code: null,
    options: ['A', 'B', 'C', 'D'],
    correctAnswer: 'A',
    explanation: 'Because',
    resultSentence: 'Result: A',
    takeaway: 'Remember A',
    commonMistake: '',
    ...overrides,
  };
}

function buildClozeWireQuestion(overrides: Record<string, unknown> = {}) {
  return {
    question: 'The code must print the doubled numbers.',
    code: 'const nums = [1, 2];\nconst doubled = nums.⟦map⟧((n) => n * 2);\nconsole.log(doubled);',
    distractors: ['filter', 'forEach', 'reduce'],
    explanation: 'Only `map` returns a new array of transformed values.',
    resultSentence: 'Solution: `nums.map((n) => n * 2)`',
    takeaway: '`map` transforms every element.',
    commonMistake: '',
    ...overrides,
  };
}

function isClozeRequest(init?: RequestInit): boolean {
  return String(init?.body).includes('cloze_quiz_questions');
}

describe('server/quiz cloze questions', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;
  const originalCrypto = global.crypto;
  const fetchMock = jest.fn<
    Promise<Response>,
    [RequestInfo | URL, RequestInit?]
  >();

  beforeEach(() => {
    process.env = { ...originalEnv, OPENAI_API_KEY: 'test-key' };
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
    global.crypto = {
      subtle: { digest: jest.fn(mockDigest) },
    } as unknown as Crypto;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    global.crypto = originalCrypto;
  });

  async function generateCloze(wireQuestion: unknown) {
    fetchMock.mockResolvedValueOnce(mockOpenAIResponse([wireQuestion]));
    return generateQuizQuestions('javascript', 'variables', 1, 'en', 1, [
      'cloze',
    ]);
  }

  it('punches the marked tokens out of the code and builds the token bank', async () => {
    const [question] = await generateCloze(buildClozeWireQuestion());

    expect(question).toEqual({
      id: expect.stringMatching(/^variables-[a-f0-9]{12}$/),
      type: 'cloze',
      question: 'The code must print the doubled numbers.',
      codeParts: [
        'const nums = [1, 2];\nconst doubled = nums.',
        '((n) => n * 2);\nconsole.log(doubled);',
      ],
      solution: ['map'],
      tokens: ['map', 'filter', 'forEach', 'reduce'],
      explanation: 'Only `map` returns a new array of transformed values.',
      resultSentence: 'Solution: `nums.map((n) => n * 2)`',
      takeaway: '`map` transforms every element.',
    });
  });

  it('supports several blanks and keeps their order', async () => {
    const [question] = await generateCloze(
      buildClozeWireQuestion({
        code: '⟦const⟧ total = 1 ⟦+⟧ 2;\nconsole.log(total);\n',
        distractors: [' var ', '-', '*'],
      })
    );

    expect(isClozeQuizQuestion(question)).toBe(true);
    if (!isClozeQuizQuestion(question)) return;
    expect(question.codeParts).toEqual([
      '',
      ' total = 1 ',
      ' 2;\nconsole.log(total);',
    ]);
    expect(question.solution).toEqual(['const', '+']);
    expect(question.tokens).toEqual(['const', '+', 'var', '-', '*']);
  });

  it('requests cloze questions with the cloze prompt and schema', async () => {
    await generateCloze(buildClozeWireQuestion());

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.text.format.name).toBe('cloze_quiz_questions');
    expect(body.input).toContain('fill-in-the-blank');
    expect(body.input).toContain('⟦map⟧');
  });

  it.each([
    [
      'no blanks',
      { code: 'const a = 1;\nconst b = 2;' },
      /expected 1-3 blanks, found 0/,
    ],
    [
      'too many blanks',
      { code: '⟦a⟧ ⟦b⟧\n⟦c⟧ ⟦d⟧' },
      /expected 1-3 blanks, found 4/,
    ],
    [
      'unbalanced markers',
      { code: 'const a = ⟦1;\nconst b = 2;' },
      /unbalanced blank markers/,
    ],
    [
      'an empty blank',
      { code: 'const a = ⟦⟧;\nconst b = 2;' },
      /blank tokens must be short/,
    ],
    [
      'a padded blank',
      { code: 'const a = ⟦ 1 ⟧;\nconst b = 2;' },
      /blank tokens must be short/,
    ],
    [
      'a multi-line blank',
      { code: 'const a = ⟦1;\nconst b = 2⟧;' },
      /blank tokens must be short/,
    ],
    ['non-string code', { code: null }, /code must be a string/],
    ['missing distractors', { distractors: null }, /distractors must be an/],
    ['too few distractors', { distractors: ['filter'] }, /expected 2-4/],
    [
      'duplicate distractors',
      { distractors: ['filter', 'filter', 'reduce'] },
      /distractors contain duplicates/,
    ],
    [
      'a distractor equal to the solution',
      { distractors: ['map', 'filter', 'reduce'] },
      /distractors must not equal a blank token/,
    ],
    ['an empty question', { question: '  ' }, /question text is empty/],
    ['an empty explanation', { explanation: '' }, /explanation is empty/],
  ])('rejects %s', async (_label, overrides, message) => {
    const result = generateCloze(buildClozeWireQuestion(overrides));

    await expect(result).rejects.toThrow(QuizValidationError);
    await expect(
      generateCloze(buildClozeWireQuestion(overrides))
    ).rejects.toThrow(message);
  });

  it('keeps escape sequences inside string literals of multi-line code', async () => {
    const [question] = await generateCloze(
      buildClozeWireQuestion({
        code: 'console.⟦log⟧("a\\nb");\nconsole.log("c\\nd");',
      })
    );

    expect(isClozeQuizQuestion(question) && question.codeParts).toEqual([
      'console.',
      '("a\\nb");\nconsole.log("c\\nd");',
    ]);
  });

  it.each([
    ['valid single-line code with escapes', 'console.⟦log⟧("a\\nb\\nc");'],
    [
      'multi-line code with literal line breaks',
      'const a = 1;\\nconst b = 2;\\nconsole.⟦log⟧(a + b);',
    ],
  ])('rejects %s instead of rewriting it', async (_label, code) => {
    await expect(
      generateCloze(buildClozeWireQuestion({ code }))
    ).rejects.toThrow('code must span multiple lines');
  });

  it('treats tokens that differ only by case as distinct', async () => {
    const [question] = await generateCloze(
      buildClozeWireQuestion({
        code: 'const name: ⟦string⟧ = "a";\nconsole.log(name);',
        distractors: ['String', 'number'],
      })
    );

    expect(isClozeQuizQuestion(question) && question.tokens).toEqual([
      'string',
      'String',
      'number',
    ]);
  });

  it('rejects a wrong number of cloze questions', async () => {
    fetchMock.mockResolvedValueOnce(mockOpenAIResponse([]));

    await expect(
      generateQuizQuestions('javascript', 'variables', 1, 'en', 1, ['cloze'])
    ).rejects.toThrow('OpenAI returned 0 cloze questions, expected 1');
  });

  it('mixes choice and cloze questions from two parallel requests', async () => {
    fetchMock.mockImplementation(async (_url, init) =>
      isClozeRequest(init)
        ? mockOpenAIResponse([
            buildClozeWireQuestion(),
            buildClozeWireQuestion({ question: 'Second cloze task.' }),
          ])
        : mockOpenAIResponse([
            buildChoiceWireQuestion({ question: 'Q1?' }),
            buildChoiceWireQuestion({ question: 'Q2?' }),
            buildChoiceWireQuestion({ question: 'Q3?' }),
          ])
    );

    const questions = await generateQuizQuestions(
      'javascript',
      'variables',
      5,
      'en',
      1,
      ['choice', 'cloze']
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(questions.map((question) => question.type ?? 'choice')).toEqual([
      'choice',
      'cloze',
      'choice',
      'cloze',
      'choice',
    ]);
  });

  it('requests cloze questions with low reasoning effort', async () => {
    await generateCloze(buildClozeWireQuestion());

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.reasoning).toEqual({ effort: 'low' });
  });

  it('generates only choice questions for mixed formats above beginner level', async () => {
    fetchMock.mockResolvedValueOnce(
      mockOpenAIResponse([
        buildChoiceWireQuestion({ question: 'Q1?' }),
        buildChoiceWireQuestion({ question: 'Q2?' }),
      ])
    );

    const questions = await generateQuizQuestions(
      'javascript',
      'variables',
      2,
      'en',
      2,
      ['choice', 'cloze']
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isClozeRequest(fetchMock.mock.calls[0][1])).toBe(false);
    expect(questions.every((question) => question.type === undefined)).toBe(
      true
    );
  });

  it('keeps single-request choice quizzes when cloze is not requested', async () => {
    fetchMock.mockResolvedValueOnce(
      mockOpenAIResponse([buildChoiceWireQuestion()])
    );

    const questions = await generateQuizQuestions(
      'javascript',
      'variables',
      1,
      'en',
      1,
      ['choice']
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(questions[0].type).toBeUndefined();
  });

  it('splits a mixed topic plan across both formats', async () => {
    fetchMock.mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      const topicIds: string[] =
        body.text.format.schema.properties.questions.items.properties.topicId
          .enum;

      return isClozeRequest(init)
        ? mockOpenAIResponse(
            topicIds.map((topicId) => ({
              topicId,
              ...buildClozeWireQuestion(),
            }))
          )
        : mockOpenAIResponse(
            topicIds.map((topicId) => ({
              topicId,
              ...buildChoiceWireQuestion(),
            }))
          );
    });

    const questions = await generateMixedQuizQuestions(
      'javascript',
      [
        { topicId: 'variables', questionCount: 1 },
        { topicId: 'loops', questionCount: 1 },
        { topicId: 'operators', questionCount: 1 },
      ],
      'en',
      1,
      ['choice', 'cloze']
    );

    expect(
      questions.map((question) => [question.topicId, question.type])
    ).toEqual([
      ['variables', undefined],
      ['loops', 'cloze'],
      ['operators', undefined],
    ]);
    expect(questions[1].id).toMatch(/^loops-[a-f0-9]{12}$/);
  });

  it('rejects mixed cloze output that violates the topic plan', async () => {
    fetchMock.mockResolvedValueOnce(
      mockOpenAIResponse([{ topicId: 'loops', ...buildClozeWireQuestion() }])
    );

    await expect(
      generateMixedQuizQuestions(
        'javascript',
        [{ topicId: 'variables', questionCount: 1 }],
        'en',
        1,
        ['cloze']
      )
    ).rejects.toThrow('topicId must be one of variables');
  });
});

describe('server/quiz/formats', () => {
  it('resolves the cloze share per requested formats', () => {
    expect(resolveClozeQuestionCount(5, ['choice'], 1)).toBe(0);
    expect(resolveClozeQuestionCount(5, ['cloze'], 1)).toBe(5);
    expect(resolveClozeQuestionCount(1, ['choice', 'cloze'], 1)).toBe(0);
    expect(resolveClozeQuestionCount(2, ['choice', 'cloze'], 1)).toBe(1);
    expect(resolveClozeQuestionCount(5, ['choice', 'cloze'], 1)).toBe(2);
    expect(resolveClozeQuestionCount(20, ['choice', 'cloze'], 1)).toBe(8);
  });

  it('keeps mixed quizzes above beginner level choice-only', () => {
    expect(resolveClozeQuestionCount(5, ['choice', 'cloze'], 2)).toBe(0);
    expect(resolveClozeQuestionCount(5, ['choice', 'cloze'], 3)).toBe(0);
    expect(resolveClozeQuestionCount(5, ['cloze'], 3)).toBe(5);
  });

  it('spreads cloze positions evenly without collisions', () => {
    expect([...resolveClozePositions(5, 2)]).toEqual([1, 3]);
    expect([...resolveClozePositions(3, 1)]).toEqual([1]);
    expect([...resolveClozePositions(4, 4)]).toEqual([0, 1, 2, 3]);
    expect(resolveClozePositions(20, 8).size).toBe(8);
  });

  it('interleaves both formats by position', () => {
    expect(
      interleaveByPositions(['a', 'b', 'c'], ['X', 'Y'], new Set([1, 3]))
    ).toEqual(['a', 'X', 'b', 'Y', 'c']);
    expect(interleaveByPositions([], ['X', 'Y'], new Set([0, 1]))).toEqual([
      'X',
      'Y',
    ]);
  });

  it('shuffles questions without moving formats to other positions', () => {
    const questions = [
      { id: 'a' },
      { id: 'X', type: 'cloze' },
      { id: 'b' },
      { id: 'Y', type: 'cloze' },
      { id: 'c' },
    ];
    const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
    const shuffled = shuffleWithinFormats(questions);
    randomSpy.mockRestore();

    expect(shuffled.map((question) => question.type ?? 'choice')).toEqual([
      'choice',
      'cloze',
      'choice',
      'cloze',
      'choice',
    ]);
    expect(shuffled.map((question) => question.id)).not.toEqual([
      'a',
      'X',
      'b',
      'Y',
      'c',
    ]);
    expect(shuffled.map((question) => question.id).sort()).toEqual([
      'X',
      'Y',
      'a',
      'b',
      'c',
    ]);
  });

  it('splits a topic plan by cloze positions', () => {
    expect(
      splitTopicPlanByFormat(
        [
          { topicId: 'a', questionCount: 2 },
          { topicId: 'b', questionCount: 2 },
          { topicId: 'c', questionCount: 1 },
        ],
        new Set([1, 3])
      )
    ).toEqual({
      choicePlan: [
        { topicId: 'a', questionCount: 1 },
        { topicId: 'b', questionCount: 1 },
        { topicId: 'c', questionCount: 1 },
      ],
      clozePlan: [
        { topicId: 'a', questionCount: 1 },
        { topicId: 'b', questionCount: 1 },
      ],
    });
  });
});
