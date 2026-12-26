import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeContentText,
  printedReadingNumbers,
  QUESTION_COUNT_CORRECTIONS
} from '../../scripts/question-bank-sync.js';

test('question bank sync preserves legacy local reading labels when the range is unchanged', () => {
  const legacyTask = {
    questionRange: [21, 22],
    questions: [
      { id: 'module-1-task-3-email-q1', number: 21 },
      { id: 'module-1-task-3-email-q2', number: 22 }
    ]
  };
  assert.deepEqual(printedReadingNumbers(legacyTask, 2, 21), [1, 2]);
});

test('question bank sync renumbers reading labels after an approved count or range change', () => {
  const legacyTask = {
    questionRange: [31, 39],
    questions: Array.from({ length: 9 }, (_, index) => ({
      id: `module-1-task-4-complete-words-q${index + 31}`,
      number: index + 31
    }))
  };
  assert.deepEqual(
    printedReadingNumbers(legacyTask, 10, 31),
    [31, 32, 33, 34, 35, 36, 37, 38, 39, 40]
  );
  assert.deepEqual(printedReadingNumbers(legacyTask, 9, 41), [41, 42, 43, 44, 45, 46, 47, 48, 49]);
  assert.deepEqual(
    QUESTION_COUNT_CORRECTIONS.map(
      item =>
        `${item.set}|${item.canonicalId}|${item.legacyQuestionCount}->${item.canonicalQuestionCount}`
    ),
    ['2026-05-24|cw-030|9->10', '2026-05-24|cw-007|8->10']
  );
});

test('question bank text comparison normalizes line endings and surrounding whitespace', () => {
  assert.equal(normalizeContentText('  first\r\n second  \r\n'), 'first\nsecond');
  assert.equal(normalizeContentText(null), '');
});
