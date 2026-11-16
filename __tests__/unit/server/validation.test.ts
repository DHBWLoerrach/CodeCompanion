import {
  toNumber,
  toQuestionCount,
  toQuestionFormats,
  toLanguage,
  requireTopicId,
  toProgrammingLanguage,
  toQuizDifficultyLevel,
  validateTopicIdForLanguage,
  validateTopicIdsForLanguage,
} from '@server/validation';

describe('server/validation', () => {
  describe('toNumber', () => {
    it('returns the number when value is a finite number', () => {
      expect(toNumber(42, 0)).toBe(42);
    });

    it('parses a numeric string', () => {
      expect(toNumber('7', 0)).toBe(7);
    });

    it('returns fallback for NaN string', () => {
      expect(toNumber('abc', 5)).toBe(5);
    });

    it('coerces null to 0', () => {
      expect(toNumber(null, 10)).toBe(0);
    });

    it('returns fallback for undefined', () => {
      expect(toNumber(undefined, 3)).toBe(3);
    });

    it('returns fallback for Infinity', () => {
      expect(toNumber(Infinity, 1)).toBe(1);
    });
  });

  describe('toQuestionFormats', () => {
    it('falls back to choice questions when no usable format is given', () => {
      expect(toQuestionFormats(undefined)).toEqual(['choice']);
      expect(toQuestionFormats('cloze')).toEqual(['choice']);
      expect(toQuestionFormats([])).toEqual(['choice']);
      expect(toQuestionFormats(['unknown', 3])).toEqual(['choice']);
    });

    it('keeps known formats, drops unknown ones, and removes duplicates', () => {
      expect(toQuestionFormats(['choice', 'cloze'])).toEqual([
        'choice',
        'cloze',
      ]);
      expect(toQuestionFormats(['cloze', 'future', 'cloze'])).toEqual([
        'cloze',
      ]);
    });
  });

  describe('toQuestionCount', () => {
    it('returns parsed count within bounds', () => {
      expect(toQuestionCount(10, 5)).toBe(10);
    });

    it('clamps to minimum 1', () => {
      expect(toQuestionCount(-5, 5)).toBe(1);
      expect(toQuestionCount(0, 5)).toBe(1);
    });

    it('clamps to maximum 20', () => {
      expect(toQuestionCount(100, 5)).toBe(20);
      expect(toQuestionCount(100000, 5)).toBe(20);
    });

    it('uses fallback for invalid value', () => {
      expect(toQuestionCount('abc', 5)).toBe(5);
    });

    it('parses string count', () => {
      expect(toQuestionCount('7', 5)).toBe(7);
    });

    it('uses fallback when count is null or undefined', () => {
      expect(toQuestionCount(null, 5)).toBe(5);
      expect(toQuestionCount(undefined, 5)).toBe(5);
    });

    it('truncates decimal counts before clamping', () => {
      expect(toQuestionCount(2.9, 5)).toBe(2);
      expect(toQuestionCount('3.8', 5)).toBe(3);
    });
  });

  describe('toLanguage', () => {
    it("returns 'en' for undefined", () => {
      expect(toLanguage(undefined)).toBe('en');
    });

    it("returns 'en' for null", () => {
      expect(toLanguage(null)).toBe('en');
    });

    it("returns 'en' for 'en'", () => {
      expect(toLanguage('en')).toBe('en');
    });

    it("returns 'de' for 'de'", () => {
      expect(toLanguage('de')).toBe('de');
    });

    it('returns null for unsupported language', () => {
      expect(toLanguage('fr')).toBeNull();
      expect(toLanguage('es')).toBeNull();
      expect(toLanguage(123)).toBeNull();
    });
  });

  describe('requireTopicId', () => {
    it('returns the string for valid topic ID', () => {
      expect(requireTopicId('variables')).toBe('variables');
    });

    it('returns null for empty string', () => {
      expect(requireTopicId('')).toBeNull();
    });

    it('returns null for non-string values', () => {
      expect(requireTopicId(undefined)).toBeNull();
      expect(requireTopicId(null)).toBeNull();
      expect(requireTopicId(42)).toBeNull();
    });
  });

  describe('toQuizDifficultyLevel', () => {
    it('returns valid difficulty levels', () => {
      expect(toQuizDifficultyLevel(1)).toBe(1);
      expect(toQuizDifficultyLevel(2)).toBe(2);
      expect(toQuizDifficultyLevel(3)).toBe(3);
    });

    it('clamps to minimum 1', () => {
      expect(toQuizDifficultyLevel(-5)).toBe(1);
      expect(toQuizDifficultyLevel(0)).toBe(1);
    });

    it('clamps to maximum 3', () => {
      expect(toQuizDifficultyLevel(99)).toBe(3);
    });

    it('uses fallback for non-numeric value', () => {
      expect(toQuizDifficultyLevel('abc', 2)).toBe(2);
    });

    it('uses default fallback of 1', () => {
      expect(toQuizDifficultyLevel(undefined)).toBe(1);
    });

    it('uses fallback for null and truncates decimals', () => {
      expect(toQuizDifficultyLevel(null, 2)).toBe(2);
      expect(toQuizDifficultyLevel(2.9)).toBe(2);
    });
  });

  describe('toProgrammingLanguage', () => {
    it('accepts all supported programming languages', () => {
      expect(toProgrammingLanguage('javascript')).toBe('javascript');
      expect(toProgrammingLanguage('python')).toBe('python');
      expect(toProgrammingLanguage('java')).toBe('java');
      expect(toProgrammingLanguage('rust')).toBe('rust');
    });

    it('uses javascript as the default when omitted', () => {
      expect(toProgrammingLanguage(undefined)).toBe('javascript');
      expect(toProgrammingLanguage(null)).toBe('javascript');
    });

    it('returns null for unsupported values', () => {
      expect(toProgrammingLanguage('php')).toBeNull();
      expect(toProgrammingLanguage('python ')).toBeNull();
    });
  });

  describe('validateTopicIdForLanguage', () => {
    it('validates topic IDs against the selected language', () => {
      expect(validateTopicIdForLanguage('variables', 'javascript')).toBe(true);
      expect(validateTopicIdForLanguage('variables', 'python')).toBe(false);
      expect(validateTopicIdForLanguage('variables-assignment', 'python')).toBe(
        true
      );
      expect(validateTopicIdForLanguage('variables-constants', 'java')).toBe(
        true
      );
      expect(validateTopicIdForLanguage('ownership', 'rust')).toBe(true);
      expect(validateTopicIdForLanguage('variables', 'rust')).toBe(false);
    });

    it('rejects empty topic IDs', () => {
      expect(validateTopicIdForLanguage('', 'javascript')).toBe(false);
    });
  });

  describe('validateTopicIdsForLanguage', () => {
    it('returns true when every topic ID is valid for the language', () => {
      expect(
        validateTopicIdsForLanguage(
          ['variables-assignment', 'data-types', 'loops'],
          'python'
        )
      ).toBe(true);
    });

    it('returns false when at least one topic ID is invalid', () => {
      expect(
        validateTopicIdsForLanguage(
          ['variables-assignment', 'not-a-python-topic'],
          'python'
        )
      ).toBe(false);
    });
  });
});
