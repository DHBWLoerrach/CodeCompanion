import type { QuizDifficultyLevel } from '@shared/skill-level';
import {
  CLOZE_BLANK_CLOSE,
  CLOZE_BLANK_OPEN,
  CLOZE_MAX_BLANKS,
  CLOZE_MIN_BLANKS,
} from './cloze';
import type { MixedQuizTopicPlanItem } from './types';

function getSingleChoiceQualityRequirements(): string {
  return `- Have exactly 4 answer options
- Have exactly one objectively correct option and three objectively incorrect distractors
- Set correctAnswer to an exact copy of the single correct option; do not paraphrase it, reword it, or change letter case
- For syntax questions, the three wrong options must contain actual syntax errors; never use alternative valid syntax as a distractor
- Never generate questions where more than one option could be syntactically valid, partially true, or context-dependent
- Avoid ambiguous or multi-select stems unless the other three options are unambiguously wrong
- Before finalizing each question, verify every option one by one and discard the question if more than one option could be defended as correct
- In the explanation, describe the correct answer by quoting its content rather than by option number or letter
- In the explanation, briefly state why each wrong option is incorrect`;
}

function getDifficultyLabel(skillLevel: QuizDifficultyLevel): string {
  return skillLevel === 1
    ? 'Beginner'
    : skillLevel === 2
      ? 'Intermediate'
      : 'Advanced';
}

function getDifficultyInstruction(skillLevel: QuizDifficultyLevel): string {
  return skillLevel === 1
    ? 'Create BEGINNER level questions: Focus on basic syntax, simple examples, and fundamental concepts. Use straightforward code snippets under 5 lines.'
    : skillLevel === 2
      ? 'Create INTERMEDIATE level questions: Include more complex scenarios, edge cases, and require deeper understanding. Use code snippets of 5-8 lines with subtle behavior.'
      : 'Create ADVANCED level questions: Focus on tricky edge cases, performance considerations, and expert-level understanding. Use complex code with multiple concepts combined.';
}

function getLanguageInstruction(
  language: string,
  programmingLanguageName: string
): string {
  return language === 'de'
    ? `Write all questions, answer options, and explanations in German (Deutsch). Keep code examples and ${programmingLanguageName} syntax in English as they are programming terms.`
    : 'Write all questions, answer options, and explanations in English.';
}

export function buildQuizInstructions(
  programmingLanguageName: string,
  language: string
): string {
  return `You are a ${programmingLanguageName} programming tutor creating quiz questions. ${
    language === 'de' ? 'Respond in German.' : 'Respond in English.'
  } Follow the provided response schema exactly.`;
}

export function buildQuizPrompt({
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
}): string {
  const languageInstruction = getLanguageInstruction(
    language,
    programmingLanguageName
  );
  const difficultyInstruction = getDifficultyInstruction(skillLevel);
  const difficultyLabel = getDifficultyLabel(skillLevel);

  return `Generate ${count} multiple-choice quiz questions about ${topicDescription} for computer science students learning ${programmingLanguageName} programming.

${languageInstruction}

DIFFICULTY LEVEL: ${difficultyLabel}
${difficultyInstruction}

Each question should:
- Test understanding of the concept, not just memorization
- Include a short code snippet when appropriate (keep code under 10 lines)
- Use "code": null when a code snippet is not needed
- Do not include Markdown fences or code snippets in the question text; put code only in the code field
${getSingleChoiceQualityRequirements()}
- In the resultSentence, state the correct result in one short sentence (e.g. "Result: \`0\`"). Use inline code for values.
- In the takeaway, provide one memorable rule the learner should remember (e.g. "\`??\` only checks for \`null\` and \`undefined\`")
- In the commonMistake, briefly explain a common misconception relevant to this question if one exists; include a comparison if helpful; use an empty string if not applicable
- In the explanation, explain why the answer is correct in 2-3 sentences and do not repeat the resultSentence or takeaway.

Important:
- Make questions progressively challenging
- Use realistic code examples students would encounter
- The response schema already defines the JSON shape, so focus on the question content
${contextExclusion ? `- ${contextExclusion}` : ''}
- Do not include any keys other than question, code, options, correctAnswer, explanation, resultSentence, takeaway, and commonMistake`;
}

export function buildMixedQuizInstructions(
  programmingLanguageName: string,
  language: string
): string {
  return `You are a ${programmingLanguageName} programming tutor creating mixed-topic quiz questions. ${
    language === 'de' ? 'Respond in German.' : 'Respond in English.'
  } Follow the provided response schema exactly.`;
}

export function buildMixedQuizPrompt({
  programmingLanguageName,
  contextExclusion,
  language,
  skillLevel,
  resolvedTopicPlan,
}: {
  programmingLanguageName: string;
  contextExclusion: string;
  language: string;
  skillLevel: QuizDifficultyLevel;
  resolvedTopicPlan: (MixedQuizTopicPlanItem & {
    topicDescription: string;
  })[];
}): string {
  const languageInstruction = getLanguageInstruction(
    language,
    programmingLanguageName
  );
  const difficultyInstruction = getDifficultyInstruction(skillLevel);
  const difficultyLabel = getDifficultyLabel(skillLevel);
  const totalCount = resolvedTopicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );

  return `Generate ${totalCount} multiple-choice quiz questions for computer science students learning ${programmingLanguageName} programming.

${languageInstruction}

DIFFICULTY LEVEL: ${difficultyLabel}
${difficultyInstruction}

TOPIC PLAN:
${resolvedTopicPlan
  .map(
    ({ topicId, questionCount, topicDescription }) =>
      `- ${topicId}: exactly ${questionCount} question(s) about ${topicDescription}`
  )
  .join('\n')}

Each question should:
- Stay primarily focused on its assigned topicId
- Test understanding of the concept, not just memorization
- Include a short code snippet when appropriate (keep code under 10 lines)
- Use "code": null when a code snippet is not needed
- Do not include Markdown fences or code snippets in the question text; put code only in the code field
${getSingleChoiceQualityRequirements()}
- In the resultSentence, state the correct result in one short sentence (e.g. "Result: \`0\`"). Use inline code for values.
- In the takeaway, provide one memorable rule the learner should remember (e.g. "\`??\` only checks for \`null\` and \`undefined\`")
- In the commonMistake, briefly explain a common misconception relevant to this question if one exists; include a comparison if helpful; use an empty string if not applicable
- In the explanation, explain why the answer is correct in 2-3 sentences and do not repeat the resultSentence or takeaway.

Important:
- Return exactly ${totalCount} questions total
- Produce exactly the requested number of questions for each topicId
- Include a topicId field on every question using only the topic IDs from the topic plan
- Avoid near-duplicate questions across the entire quiz
- Use realistic code examples students would encounter
- The response schema already defines the JSON shape, so focus on the question content
${contextExclusion ? `- ${contextExclusion}` : ''}
- Do not include any keys other than topicId, question, code, options, correctAnswer, explanation, resultSentence, takeaway, and commonMistake`;
}

function getClozeQualityRequirements(): string {
  return `- In the question, state in one or two sentences exactly what the completed code must do (for example its output or behavior), so that only one completion is correct
- Never mention or hint at the blank tokens in the question text, and do not put code or Markdown fences into the question text
- Put a complete, correct code snippet of 3 to 10 lines into the code field, without Markdown fences
- The snippet must be self-contained as shown: define every name it uses, keep one statement per line, and never cut it off
- Mark ${CLOZE_MIN_BLANKS} to ${CLOZE_MAX_BLANKS} tokens in the code as blanks by wrapping each one in ${CLOZE_BLANK_OPEN} and ${CLOZE_BLANK_CLOSE}, for example: const doubled = nums.${CLOZE_BLANK_OPEN}map${CLOZE_BLANK_CLOSE}((n) => n * 2);
- The text between ${CLOZE_BLANK_OPEN} and ${CLOZE_BLANK_CLOSE} is the solution: removing only the marker characters must yield the correct code
- Prefer two blanks per question; use a single blank only when the snippet has no second token that carries the concept
- Each blank must be a single short token (keyword, operator, method name, type, or literal) of at most 20 characters, on one line, without leading or trailing spaces
- Blank the tokens that carry the concept being tested; never blank arbitrary variable names, comments, or text inside string literals
- Use ${CLOZE_BLANK_OPEN} and ${CLOZE_BLANK_CLOSE} only for blanks and nowhere else
- Provide exactly 3 distractors: plausible tokens of the same kind as the blanks that make the code fail or behave differently than the question demands when placed into any blank
- Distractors must be wrong beyond doubt: each one must cause a compile error, a runtime error, or a visibly different output of the shown program. Never use a token the language would also accept with the same result, such as a wider or related type, an elided lifetime, or an equivalent function
- Make the difference observable: the snippet must run the code under test and print the result that the question states
- No distractor may be identical to a blank token, and neither a distractor nor the token of another blank may be a valid alternative for any blank
- Before finalizing each question, try every distractor in every blank and discard the question if the resulting code would still satisfy the question
- In the explanation, quote the tokens themselves; never refer to blanks or tokens by number or letter`;
}

function getClozeFieldRequirements(): string {
  return `- In the resultSentence, show the completed key line or expression in one short sentence using inline code (e.g. "Solution: \`nums.map((n) => n * 2)\`")
- In the takeaway, provide one memorable rule the learner should remember
- In the commonMistake, briefly explain a common misconception relevant to this question if one exists; use an empty string if not applicable
- In the explanation, explain in 2-3 sentences why these tokens are required and why the distractors do not work; do not repeat the resultSentence or takeaway`;
}

export function buildClozeQuizPrompt({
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
}): string {
  return `Generate ${count} fill-in-the-blank code questions about ${topicDescription} for computer science students learning ${programmingLanguageName} programming. The learner sees the code with gaps and fills them by picking tokens from a small token bank.

${getLanguageInstruction(language, programmingLanguageName)}

DIFFICULTY LEVEL: ${getDifficultyLabel(skillLevel)}
${getDifficultyInstruction(skillLevel)}

Each question should:
- Test understanding of the concept, not just memorization
${getClozeQualityRequirements()}
${getClozeFieldRequirements()}

Important:
- Use realistic code examples students would encounter
- Avoid near-duplicate questions
- The response schema already defines the JSON shape, so focus on the question content
${contextExclusion ? `- ${contextExclusion}` : ''}
- Do not include any keys other than question, code, distractors, explanation, resultSentence, takeaway, and commonMistake`;
}

export function buildMixedClozeQuizPrompt({
  programmingLanguageName,
  contextExclusion,
  language,
  skillLevel,
  resolvedTopicPlan,
}: {
  programmingLanguageName: string;
  contextExclusion: string;
  language: string;
  skillLevel: QuizDifficultyLevel;
  resolvedTopicPlan: (MixedQuizTopicPlanItem & {
    topicDescription: string;
  })[];
}): string {
  const totalCount = resolvedTopicPlan.reduce(
    (sum, item) => sum + item.questionCount,
    0
  );

  return `Generate ${totalCount} fill-in-the-blank code questions for computer science students learning ${programmingLanguageName} programming. The learner sees the code with gaps and fills them by picking tokens from a small token bank.

${getLanguageInstruction(language, programmingLanguageName)}

DIFFICULTY LEVEL: ${getDifficultyLabel(skillLevel)}
${getDifficultyInstruction(skillLevel)}

TOPIC PLAN:
${resolvedTopicPlan
  .map(
    ({ topicId, questionCount, topicDescription }) =>
      `- ${topicId}: exactly ${questionCount} question(s) about ${topicDescription}`
  )
  .join('\n')}

Each question should:
- Stay primarily focused on its assigned topicId
- Test understanding of the concept, not just memorization
${getClozeQualityRequirements()}
${getClozeFieldRequirements()}

Important:
- Return exactly ${totalCount} questions total
- Produce exactly the requested number of questions for each topicId
- Include a topicId field on every question using only the topic IDs from the topic plan
- Avoid near-duplicate questions across the entire quiz
- Use realistic code examples students would encounter
- The response schema already defines the JSON shape, so focus on the question content
${contextExclusion ? `- ${contextExclusion}` : ''}
- Do not include any keys other than topicId, question, code, distractors, explanation, resultSentence, takeaway, and commonMistake`;
}
