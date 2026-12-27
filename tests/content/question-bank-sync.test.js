import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { parseExamDocument } from '../../content-core/parsers/index.js';
import {
  LISTENING_IMAGE_ASSIGNMENTS_PATH,
  listeningImageAssetName,
  listeningImageSlotKey,
  normalizeContentText,
  printedReadingNumbers,
  QUESTION_COUNT_CORRECTIONS
} from '../../scripts/question-bank-sync.js';

const root = path.resolve(import.meta.dirname, '../..');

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

test('listening image assignments cover all 58 sets with named canonical pool files', () => {
  const assignments = JSON.parse(fs.readFileSync(LISTENING_IMAGE_ASSIGNMENTS_PATH, 'utf8'));
  const sets = Object.entries(assignments.sets);
  const poolFiles = new Set(Object.values(assignments.sets).flatMap(slots => Object.values(slots)));
  assert.equal(sets.length, 58);
  assert.equal(assignments.assignmentCount, 1288);
  assert.equal(
    sets.reduce((total, [, slots]) => total + Object.keys(slots).length, 0),
    1288
  );
  assert.equal(poolFiles.size, 27);
  for (const poolFile of poolFiles) {
    assert.match(poolFile, /^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/);
    assert.match(listeningImageAssetName(poolFile), /^canon-listening-image-[a-z0-9-]+\.png$/);
  }
  assert.equal(listeningImageSlotKey(1, 2, 3), 'm1.t2.q3');
  assert.equal(listeningImageSlotKey(1, 2), 'm1.t2.task');
  assert.throws(() => listeningImageSlotKey(0, 1), /positive module and task/);
});

test('all restored listening documents reference their assigned images at every slot', () => {
  const assignments = JSON.parse(fs.readFileSync(LISTENING_IMAGE_ASSIGNMENTS_PATH, 'utf8'));
  let totalSlots = 0;
  for (const [set, slots] of Object.entries(assignments.sets)) {
    const sourcePath = `assets/questions/listening/${set}/listening-${set}.md`;
    const markdown = fs.readFileSync(path.join(root, sourcePath), 'utf8');
    const document = parseExamDocument('listening', markdown, {
      id: `listening-${set}`,
      tpoId: set,
      sourcePath
    });
    const actualSlots = new Set();
    for (const module of document.modules) {
      for (const task of module.tasks) {
        if (task.type === 'listen-response') {
          assert.equal(task.image, null, `${set} m${module.number}.t${task.number}: task image`);
          for (const question of task.questions) {
            const slot = listeningImageSlotKey(module.number, task.number, question.number);
            assert.equal(actualSlots.has(slot), false, `${set} ${slot}: duplicate image slot`);
            actualSlots.add(slot);
            assert.equal(
              question.image,
              listeningImageAssetName(slots[slot]),
              `${set} ${slot}: question image`
            );
          }
          continue;
        }
        const slot = listeningImageSlotKey(module.number, task.number);
        assert.equal(actualSlots.has(slot), false, `${set} ${slot}: duplicate image slot`);
        actualSlots.add(slot);
        const expected = listeningImageAssetName(slots[slot]);
        assert.equal(task.image, expected, `${set} ${slot}: task image`);
        for (const question of task.questions) {
          assert.equal(question.image, expected, `${set} ${slot}: inherited question image`);
        }
      }
    }
    assert.deepEqual([...actualSlots].sort(), Object.keys(slots).sort(), `${set}: image slots`);
    totalSlots += actualSlots.size;
  }
  assert.equal(totalSlots, 1288);
});
