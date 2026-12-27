import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseExamDocument } from '../content-core/parsers/index.js';
import { findCanonicalItem, loadBankIndex } from './question-bank-content.js';

/**
 * Read the canonical TOEFL bank and regenerate the tracked desktop Markdown.
 * The bank is read-only for this module: only legacy assets are written, and
 * every derived filename/media record is deterministic so a re-run is a no-op.
 */

export const ROOT_DIRECTORY = path.resolve(import.meta.dirname, '..');
export const DEFAULT_BANK_DIRECTORY = process.env.TOEFL_BANK_DIR || 'D:\\托福题库';
export const BASELINE_PATH = path.join(
  ROOT_DIRECTORY,
  'scripts',
  'question-bank-sync-baseline.json'
);
export const LISTENING_IMAGE_ASSIGNMENTS_PATH = path.join(
  ROOT_DIRECTORY,
  'scripts',
  'question-bank-listening-images.json'
);
export const SECTIONS = Object.freeze(['reading', 'writing', 'speaking', 'listening']);

/**
 * The owner approved completing both canonical complete-words tasks in
 * 2026-05-24. Their old sources had 9 and 8 blanks while the canonical items
 * have 10. Reading question numbers are therefore shifted inside Module 1;
 * task ids, module structure and every other set keep their original ids.
 */
export const QUESTION_COUNT_CORRECTIONS = Object.freeze([
  Object.freeze({
    set: '2026-05-24',
    section: 'reading',
    module: 1,
    task: 4,
    canonicalId: 'cw-030',
    legacyQuestionCount: 9,
    canonicalQuestionCount: 10,
    reason: 'Owner approved canonical 10-blank Supply and Demand; following readings shift by one.'
  }),
  Object.freeze({
    set: '2026-05-24',
    section: 'reading',
    module: 1,
    task: 6,
    canonicalId: 'cw-007',
    legacyQuestionCount: 8,
    canonicalQuestionCount: 10,
    reason:
      'Owner approved canonical 10-blank Lonesome George; following readings shift by two more.'
  })
]);

const correctionKey = correction =>
  `${correction.set}|${correction.section}|${correction.module}|${correction.task}`;
const CORRECTIONS = new Map(
  QUESTION_COUNT_CORRECTIONS.map(correction => [correctionKey(correction), correction])
);

function ensure(condition, message) {
  if (!condition) throw new Error(`Question bank sync: ${message}`);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function extensionOf(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  ensure(extension !== '', `media has no file extension: ${filePath}`);
  return extension;
}

function localFileName(ownerId, stem) {
  ensure(/^[a-z0-9-]+$/.test(ownerId), `unsafe canonical id for media filename: ${ownerId}`);
  ensure(/^[a-z0-9-]+$/.test(stem), `unsafe media role for ${ownerId}: ${stem}`);
  return `canon-${ownerId}-${stem}`;
}

export function normalizeContentText(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n');
}

function requireSingleLine(value, context) {
  const text = String(value ?? '').trim();
  ensure(text !== '', `${context}: empty value`);
  ensure(
    !/[\r\n]/.test(text),
    `${context}: multiline value cannot be represented by legacy Markdown`
  );
  return text;
}

function hashText(value) {
  return createHash('sha256').update(value).digest('hex');
}

function loadMapping(rootDirectory) {
  const mappingPath = path.join(rootDirectory, 'scripts', 'question-bank-mapping.json');
  const mapping = readJson(mappingPath);
  ensure(mapping.schemaVersion === 1, 'unsupported mapping schemaVersion');
  ensure(mapping.sets && typeof mapping.sets === 'object', 'mapping has no sets');
  ensure(
    mapping.bank?.total === 2038,
    'mapping must be based on the 2038-item canonical bank index'
  );
  return mapping;
}

function loadListeningImageAssignments(rootDirectory, bankDirectory) {
  const assignments = readJson(
    path.join(rootDirectory, 'scripts', 'question-bank-listening-images.json')
  );
  ensure(assignments.schemaVersion === 1, 'unsupported listening image assignment schemaVersion');
  ensure(
    assignments.sets && typeof assignments.sets === 'object' && !Array.isArray(assignments.sets),
    'listening image assignments have no sets'
  );
  const manifest = readJson(path.join(bankDirectory, '听力', 'images', '_manifest.json'));
  ensure(
    Array.isArray(manifest.files) && manifest.files.length === 27,
    `expected 27 canonical listening pool images, got ${manifest.files?.length}`
  );
  const poolFiles = new Set(manifest.files.map(image => image.file));
  let count = 0;
  for (const [set, slots] of Object.entries(assignments.sets)) {
    ensure(
      slots && typeof slots === 'object' && !Array.isArray(slots),
      `${set}: listening image assignments must be an object`
    );
    for (const [slot, poolFile] of Object.entries(slots)) {
      ensure(
        typeof poolFile === 'string' && poolFiles.has(poolFile),
        `${set} ${slot}: listening image ${poolFile} is not in the canonical pool`
      );
      count += 1;
    }
  }
  ensure(count === assignments.assignmentCount, 'listening image assignment count differs');
  ensure(count === 1288, `expected 1288 listening image slots, got ${count}`);
  return assignments.sets;
}

function createCanonicalLoader(bankDirectory, mapping) {
  const indexItems = loadBankIndex(bankDirectory);
  ensure(
    indexItems.size === mapping.bank.total,
    'bank index item count differs from the mapping snapshot'
  );
  const cache = new Map();
  const load = id => {
    ensure(typeof id === 'string' && id !== '', 'mapping contains an empty canonical id');
    ensure(indexItems.has(id), `index has no canonical item ${id}`);
    if (!cache.has(id)) {
      const item = findCanonicalItem(bankDirectory, indexItems, id);
      ensure(item.id === id, `canonical ${id}: front matter id is ${item.id}`);
      cache.set(id, item);
    }
    return cache.get(id);
  };
  return { load, count: cache.size };
}

function assertSameKeys(expected, actual, label) {
  const expectedKeys = [...expected].sort();
  const actualKeys = Object.keys(actual).sort();
  ensure(
    JSON.stringify(expectedKeys) === JSON.stringify(actualKeys),
    `${label}: mapping keys differ from legacy tasks (expected ${expectedKeys.length}, got ${actualKeys.length})`
  );
}

function writingKey(type, number) {
  if (type === 'build-sentence') return `Build a Sentence – ${number}`;
  if (type === 'write-email') return `Write an Email – ${number}`;
  ensure(type === 'academic-discussion', `unknown writing task type ${type}`);
  return `Write for an Academic Discussion – ${number}`;
}

function normalizeSpeakingKey(value) {
  return value.replace(/[–—-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function speakingKey(task, mappingSection, label) {
  const matches = Object.keys(mappingSection).filter(
    key => normalizeSpeakingKey(key) === normalizeSpeakingKey(task.title)
  );
  ensure(
    matches.length === 1,
    `${label}: cannot resolve one speaking mapping key for "${task.title}"`
  );
  return matches[0];
}

function expectedReadingKeys(document) {
  return document.modules.flatMap(module =>
    module.tasks.map(task => `${module.number}|${task.number}`)
  );
}

function expectedListeningKeys(document) {
  return document.modules.flatMap(module =>
    module.tasks.map(task => `${module.number}|${task.number}`)
  );
}

function expectedWritingKeys(document) {
  return document.modules.flatMap(module =>
    module.tasks.flatMap(task =>
      task.questions.map(question => writingKey(task.type, question.number))
    )
  );
}

function renderChoiceLines(number, question) {
  return [
    `${number}. ${question.prompt}`,
    ...question.options.map(option => `${option.label}. ${option.text}`),
    '[ANSWER]',
    question.answer,
    '[/ANSWER]'
  ].join('\n');
}

function readingCanonicalCount(canonical) {
  return canonical.content.kind === 'complete-words'
    ? canonical.content.answers.length
    : canonical.content.questions.length;
}

export function printedReadingNumbers(task, count, start, context = 'reading') {
  const end = start + count - 1;
  const preservePrintedNumbers =
    task.questions.length === count &&
    JSON.stringify(task.questionRange ?? null) === JSON.stringify([start, end]);
  if (!preservePrintedNumbers) return Array.from({ length: count }, (_, index) => start + index);
  return task.questions.map(oldQuestion => {
    const suffix = /-q(\d+)$/.exec(oldQuestion.id);
    ensure(suffix, `${context}: legacy question has no numeric suffix: ${oldQuestion.id}`);
    return Number(suffix[1]);
  });
}

function renderReadingTask(task, canonical, start) {
  const content = canonical.content;
  const count = readingCanonicalCount(canonical);
  ensure(count > 0, `${canonical.id}: canonical item has no questions`);
  const end = start + count - 1;
  const heading = `### Task ${task.number} ${task.title} (Questions ${start}–${end})`;
  if (task.type === 'complete-words') {
    ensure(content.kind === 'complete-words', `${canonical.id}: expected complete-words content`);
    return [
      heading,
      '',
      content.passage,
      '',
      '[ANSWER]',
      ...content.answers.map((answer, index) => `${index + 1}:${answer}`),
      '[/ANSWER]'
    ].join('\n');
  }
  ensure(
    content.kind === 'reading-daily-life' || content.kind === 'reading-academic',
    `${canonical.id}: unexpected content kind for reading`
  );
  const names = { 'reading-daily-life': 'daily life', 'reading-academic': 'academic' };
  ensure(
    content.questions.length === count,
    `${canonical.id}: choice count changed while rendering`
  );
  if (content.kind === 'reading-academic') {
    ensure(
      task.type === 'academic-passage',
      `${canonical.id}: task ${task.id} should be academic-passage`
    );
  } else {
    ensure(
      !['academic-passage', 'complete-words'].includes(task.type),
      `${canonical.id}: task ${task.id} should be reading daily life, got ${task.type}`
    );
  }
  const printedNumbers = printedReadingNumbers(task, count, start, canonical.id);
  const body = content.questions
    .map((question, index) => renderChoiceLines(printedNumbers[index], question))
    .join('\n\n');
  return [heading, '', content.passage, '', body, '', `<!-- ${names[content.kind]} -->`]
    .slice(0, -1)
    .join('\n')
    .trimEnd();
}

function addMedia(document, mediaMap, rootDirectory, sourcePath, ownerId, stem) {
  ensure(typeof sourcePath === 'string' && sourcePath !== '', `${ownerId}: missing media path`);
  ensure(fs.existsSync(sourcePath), `${ownerId}: canonical media not found: ${sourcePath}`);
  ensure(
    fs.statSync(sourcePath).isFile(),
    `${ownerId}: canonical media is not a file: ${sourcePath}`
  );
  const name = `${localFileName(ownerId, stem)}${extensionOf(sourcePath)}`;
  const destination = path.join(path.dirname(document.filePath), name);
  const existing = mediaMap.get(destination);
  if (existing) {
    ensure(existing.from === sourcePath, `${ownerId}: two canonical files map to ${name}`);
    return name;
  }
  mediaMap.set(destination, {
    from: sourcePath,
    to: destination,
    relativePath: path.relative(rootDirectory, destination).replaceAll('\\', '/'),
    ownerId
  });
  return name;
}

function renderReading(document, mappingSection, loadCanonical) {
  assertSameKeys(expectedReadingKeys(document.oldDoc), mappingSection, `${document.set} reading`);
  const modules = [];
  for (const module of document.oldDoc.modules) {
    let nextNumber = module.tasks[0]?.questionRange?.[0] ?? 1;
    const tasks = [];
    for (const task of module.tasks) {
      const key = `${module.number}|${task.number}`;
      const canonicalId = mappingSection[key];
      ensure(
        typeof canonicalId === 'string',
        `${document.set} reading ${key}: expected one canonical id`
      );
      const canonical = loadCanonical(canonicalId);
      tasks.push(renderReadingTask(task, canonical, nextNumber));
      nextNumber += readingCanonicalCount(canonical);
    }
    modules.push([`## Module ${module.number}`, '', tasks.join('\n\n---\n\n')].join('\n'));
  }
  return [`# reading-${document.set}`, '', modules.join('\n\n---\n\n'), ''].join('\n');
}

function listeningKindForTaskType(type) {
  if (type === 'conversation') return 'conversation';
  if (type === 'announcement') return 'announcement';
  if (type === 'academic-talk') return 'talk';
  return null;
}

function contentLines(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
}

export function listeningImageSlotKey(moduleNumber, taskNumber, questionNumber = null) {
  ensure(
    Number.isInteger(moduleNumber) &&
      moduleNumber > 0 &&
      Number.isInteger(taskNumber) &&
      taskNumber > 0,
    'listening image slot needs positive module and task numbers'
  );
  if (questionNumber === null) return `m${moduleNumber}.t${taskNumber}.task`;
  ensure(
    Number.isInteger(questionNumber) && questionNumber > 0,
    'invalid listening question number'
  );
  return `m${moduleNumber}.t${taskNumber}.q${questionNumber}`;
}

export function listeningImageAssetName(poolFile) {
  ensure(
    typeof poolFile === 'string' &&
      poolFile === path.basename(poolFile) &&
      extensionOf(poolFile) === '.png',
    `invalid listening pool image: ${poolFile}`
  );
  return `${localFileName('listening-image', path.basename(poolFile, '.png'))}.png`;
}

function addListeningImage(document, mediaMap, poolFile) {
  listeningImageAssetName(poolFile);
  const sourcePath = path.join(document.bankDirectory, '听力', 'images', poolFile);
  return addMedia(
    document,
    mediaMap,
    document.rootDirectory,
    sourcePath,
    'listening-image',
    path.basename(poolFile, '.png')
  );
}

function renderListening(document, mappingSection, loadCanonical, mediaMap) {
  assertSameKeys(
    expectedListeningKeys(document.oldDoc),
    mappingSection,
    `${document.set} listening`
  );
  const imageAssignments = document.listeningImageAssignments;
  ensure(
    imageAssignments && typeof imageAssignments === 'object',
    `${document.set} listening: recovered image assignments are missing`
  );
  const assignedSlots = new Set();
  const imageFor = (moduleNumber, taskNumber, questionNumber = null) => {
    const slot = listeningImageSlotKey(moduleNumber, taskNumber, questionNumber);
    ensure(!assignedSlots.has(slot), `${document.set} listening ${slot}: duplicate image slot`);
    const poolFile = imageAssignments[slot];
    ensure(typeof poolFile === 'string', `${document.set} listening ${slot}: image is unassigned`);
    assignedSlots.add(slot);
    return addListeningImage(document, mediaMap, poolFile);
  };
  const modules = [];
  for (const module of document.oldDoc.modules) {
    const tasks = [];
    for (const task of module.tasks) {
      const key = `${module.number}|${task.number}`;
      const canonicalIds = mappingSection[key];
      ensure(
        Array.isArray(canonicalIds) && canonicalIds.length === task.questions.length,
        `${document.set} listening ${key}: mapping has ${canonicalIds?.length} ids for ${task.questions.length} questions`
      );
      const items = canonicalIds.map(id => loadCanonical(id));
      const lines = [`### ${task.title}`, ''];
      if (task.type === 'listen-response') {
        for (const [index, legacyQuestion] of task.questions.entries()) {
          const canonical = items[index];
          ensure(
            canonical.kind === 'listen-response',
            `${canonical.id}: expected listen-response content`
          );
          ensure(
            canonical.content.questions.length === 1,
            `${canonical.id}: listen-response canonical item must have exactly one question`
          );
          const contentQuestion = canonical.content.questions[0];
          const audio = addMedia(
            document,
            mediaMap,
            document.rootDirectory,
            canonical.content.audio,
            canonical.id,
            'audio'
          );
          const image = imageFor(module.number, task.number, legacyQuestion.number);
          lines.push(`${legacyQuestion.number}. ${contentQuestion.prompt}`);
          lines.push(`image: ${image}`);
          lines.push(`audio: ${audio}`);
          lines.push(...contentQuestion.options.map(option => `${option.label}. ${option.text}`));
          lines.push('[ANSWER]', contentQuestion.answer, '[/ANSWER]', '');
        }
      } else {
        const canonical = items[0];
        ensure(
          items.every(item => item.id === canonical.id),
          `${document.set} listening ${key}: one task must map to one canonical audio item`
        );
        ensure(
          canonical.kind === listeningKindForTaskType(task.type),
          `${canonical.id}: canonical kind ${canonical.kind} does not match legacy ${task.type}`
        );
        ensure(
          canonical.content.questions.length === task.questions.length,
          `${canonical.id}: canonical has ${canonical.content.questions.length} questions, legacy has ${task.questions.length}`
        );
        const audio = addMedia(
          document,
          mediaMap,
          document.rootDirectory,
          canonical.content.audio,
          canonical.id,
          'audio'
        );
        const image = imageFor(module.number, task.number);
        lines.push(`audio: ${audio}`, `image: ${image}`, '');
        const transcript = contentLines(canonical.content.transcript);
        ensure(transcript.length > 0, `${canonical.id}: listening transcript is empty`);
        lines.push(...transcript, '');
        for (const [index, legacyQuestion] of task.questions.entries()) {
          const contentQuestion = canonical.content.questions[index];
          lines.push(`${legacyQuestion.number}. ${contentQuestion.prompt}`);
          lines.push(...contentQuestion.options.map(option => `${option.label}. ${option.text}`));
          lines.push('[ANSWER]', contentQuestion.answer, '[/ANSWER]', '');
        }
      }
      tasks.push(lines.join('\n').trimEnd());
    }
    modules.push([`## Module ${module.number}`, '', tasks.join('\n\n')].join('\n'));
  }
  ensure(
    assignedSlots.size === Object.keys(imageAssignments).length,
    `${document.set} listening: recovered image assignments contain unused slots`
  );
  return [`# listening-${document.set}`, '', modules.join('\n\n'), ''].join('\n');
}

function writingAvatarSource(bankDirectory, name, context) {
  const clean = requireSingleLine(name, context);
  ensure(
    path.basename(clean) === clean && clean !== '.' && clean !== '..',
    `${context}: unsafe avatar name`
  );
  const source = path.join(bankDirectory, '写作', 'avatars', clean);
  ensure(fs.existsSync(source), `${context}: canonical avatar not found: ${source}`);
  return source;
}

function renderWriting(document, mappingSection, loadCanonical, mediaMap, bankDirectory) {
  const taskByType = new Map(
    document.oldDoc.modules.flatMap(module => module.tasks).map(task => [task.type, task])
  );
  const expectedKeys = expectedWritingKeys(document.oldDoc);
  assertSameKeys(expectedKeys, mappingSection, `${document.set} writing`);
  const sections = [];
  for (const type of ['build-sentence', 'write-email', 'academic-discussion']) {
    const task = taskByType.get(type);
    if (!task) continue;
    const blocks = [];
    for (const legacyQuestion of task.questions) {
      const key = writingKey(type, legacyQuestion.number);
      const canonical = loadCanonical(mappingSection[key]);
      const content = canonical.content;
      if (type === 'build-sentence') {
        ensure(
          content.kind === 'build-sentence',
          `${canonical.id}: expected build-sentence content`
        );
        const speakerA = requireSingleLine(content.speakerA, `${canonical.id} Speaker A`);
        const speakerB = requireSingleLine(content.speakerB, `${canonical.id} Speaker B`);
        const answer = requireSingleLine(content.answer, `${canonical.id} answer`);
        ensure(content.candidates.length > 0, `${canonical.id}: no candidates`);
        content.candidates.forEach((candidate, index) =>
          requireSingleLine(candidate, `${canonical.id} candidate ${index + 1}`)
        );
        const speakerAImage = addMedia(
          document,
          mediaMap,
          document.rootDirectory,
          writingAvatarSource(
            bankDirectory,
            canonical.data.speaker_a_image,
            `${canonical.id} speaker_a_image`
          ),
          canonical.id,
          'speaker-a'
        );
        const speakerBImage = addMedia(
          document,
          mediaMap,
          document.rootDirectory,
          writingAvatarSource(
            bankDirectory,
            canonical.data.speaker_b_image,
            `${canonical.id} speaker_b_image`
          ),
          canonical.id,
          'speaker-b'
        );
        blocks.push(
          [
            `### Build a Sentence – ${legacyQuestion.number}`,
            '',
            `speaker_a_image: ${speakerAImage}`,
            `speaker_b_image: ${speakerBImage}`,
            `Speaker A: ${speakerA}`,
            `Speaker B: ${speakerB}`,
            `Candidates: ${content.candidates.join(' / ')}`,
            '\\[ANSWER\\]',
            answer,
            '\\[/ANSWER\\]'
          ].join('\n')
        );
      } else if (type === 'write-email') {
        ensure(content.kind === 'write-email', `${canonical.id}: expected write-email content`);
        const scenario = requireSingleLine(content.scenario, `${canonical.id} scenario`);
        const to = requireSingleLine(content.to, `${canonical.id} recipient`);
        const subject = requireSingleLine(content.subject, `${canonical.id} subject`);
        ensure(content.requirements.length > 0, `${canonical.id}: no email requirements`);
        content.requirements.forEach((requirement, index) =>
          requireSingleLine(requirement, `${canonical.id} requirement ${index + 1}`)
        );
        blocks.push(
          [
            `### Write an Email – ${legacyQuestion.number}`,
            '',
            `Identity: ${scenario}`,
            `To: ${to}`,
            `Subject: ${subject}`,
            'Requirements:',
            ...content.requirements.map(requirement => `- ${requirement}`)
          ].join('\n')
        );
      } else {
        ensure(
          content.kind === 'academic-discussion',
          `${canonical.id}: expected academic-discussion content`
        );
        ensure(content.students.length === 2, `${canonical.id}: expected exactly two students`);
        const subject = requireSingleLine(content.subject, `${canonical.id} subject`);
        const instructor = requireSingleLine(content.instructor, `${canonical.id} instructor`);
        const professor = requireSingleLine(content.professor, `${canonical.id} professor`);
        const hint = content.hint ? requireSingleLine(content.hint, `${canonical.id} hint`) : '';
        content.requirements.forEach((requirement, index) =>
          requireSingleLine(requirement, `${canonical.id} requirement ${index + 1}`)
        );
        const professorImage = addMedia(
          document,
          mediaMap,
          document.rootDirectory,
          writingAvatarSource(
            bankDirectory,
            canonical.data.professor_image,
            `${canonical.id} professor_image`
          ),
          canonical.id,
          'professor'
        );
        const studentLines = [];
        for (const [index, student] of content.students.entries()) {
          const role = index === 0 ? 'student-a' : 'student-b';
          const imageField = index === 0 ? 'student_a_image' : 'student_b_image';
          const image = addMedia(
            document,
            mediaMap,
            document.rootDirectory,
            writingAvatarSource(
              bankDirectory,
              canonical.data[imageField],
              `${canonical.id} ${imageField}`
            ),
            canonical.id,
            role
          );
          ensure(
            /^[A-Za-z_ ]+$/.test(student.name) &&
              !['subject', 'instructor', 'hint', 'subtitle'].includes(student.name.toLowerCase()),
            `${canonical.id}: student name cannot be represented by legacy metadata: ${student.name}`
          );
          studentLines.push(
            `${imageField}: ${image}`,
            `${student.name}: ${requireSingleLine(student.text, `${canonical.id} student ${index + 1}`)}`
          );
        }
        const lines = [
          `### Write for an Academic Discussion – ${legacyQuestion.number}`,
          '',
          `Subject: ${subject}`,
          `Instructor: ${instructor}`,
          `professor_image: ${professorImage}`,
          `Professor: ${professor}`,
          ...studentLines,
          ...content.requirements.map(requirement => `- ${requirement}`)
        ];
        if (hint) lines.push(`Hint: ${hint}`);
        blocks.push(lines.join('\n'));
      }
    }
    sections.push([`## ${task.title}`, '', blocks.join('\n\n')].join('\n'));
  }
  return [`# writing-${document.set}`, '', sections.join('\n\n'), ''].join('\n');
}

function renderSpeaking(document, mappingSection, loadCanonical, mediaMap) {
  const usedKeys = [];
  const modules = [];
  for (const module of document.oldDoc.modules) {
    const tasks = [];
    for (const task of module.tasks) {
      const key = speakingKey(task, mappingSection, `${document.set} speaking`);
      usedKeys.push(key);
      const canonical = loadCanonical(mappingSection[key]);
      ensure(
        canonical.kind === task.type,
        `${canonical.id}: canonical speaking kind ${canonical.kind} does not match legacy ${task.type}`
      );
      ensure(
        canonical.content.rows.length === task.questions.length,
        `${canonical.id}: canonical has ${canonical.content.rows.length} rows, legacy has ${task.questions.length}`
      );
      ensure(
        typeof canonical.content.image === 'string',
        `${canonical.id}: no speaking scenario image`
      );
      const scenarioImage = addMedia(
        document,
        mediaMap,
        document.rootDirectory,
        canonical.content.image,
        canonical.id,
        'scenario'
      );
      const lines = [
        `### ${key}`,
        '',
        `scenario_title: ${requireSingleLine(canonical.content.scenario, `${canonical.id} scenario`)}`,
        `scenario_image: ${scenarioImage}`
      ];
      for (const [index, legacyQuestion] of task.questions.entries()) {
        const row = canonical.content.rows[index];
        const transcript = requireSingleLine(
          row.transcript,
          `${canonical.id} row ${index + 1} transcript`
        );
        const audio = addMedia(
          document,
          mediaMap,
          document.rootDirectory,
          row.audio,
          canonical.id,
          `q${legacyQuestion.number}-audio`
        );
        const image = row.image
          ? addMedia(
              document,
              mediaMap,
              document.rootDirectory,
              row.image,
              canonical.id,
              `q${legacyQuestion.number}-image`
            )
          : scenarioImage;
        lines.push(
          '',
          `${legacyQuestion.number}.`,
          `image: ${image}`,
          `audio: ${audio}`,
          `transcript: ${transcript}`
        );
      }
      tasks.push(lines.join('\n'));
    }
    modules.push(tasks.join('\n\n'));
  }
  assertSameKeys(usedKeys, mappingSection, `${document.set} speaking`);
  return ['# Speaking Section', '', modules.join('\n\n'), ''].join('\n');
}

function mediaNameFor(rootDirectory, filePath, ownerId, stem, sourcePath) {
  ensure(typeof sourcePath === 'string', `${ownerId}: missing media source for ${stem}`);
  return `${localFileName(ownerId, stem)}${extensionOf(sourcePath)}`;
}

/**
 * Parse every legacy source, render canonical replacements in memory and
 * validate that the output still has the same dates/tasks/question ids
 * (apart from the explicitly owner-approved 2026-05-24 reading corrections).
 */
export function buildSyncPlan({
  rootDirectory = ROOT_DIRECTORY,
  bankDirectory = DEFAULT_BANK_DIRECTORY
} = {}) {
  const rootDir = path.resolve(rootDirectory);
  const bankDir = path.resolve(bankDirectory);
  ensure(fs.existsSync(path.join(bankDir, 'index.json')), `canonical bank not found at ${bankDir}`);
  const mapping = loadMapping(rootDir);
  ensure(
    Object.keys(mapping.sets).length === 58,
    `mapping must contain 58 sets, got ${Object.keys(mapping.sets).length}`
  );
  const listeningImages = loadListeningImageAssignments(rootDir, bankDir);
  const canonicalLoader = createCanonicalLoader(bankDir, mapping);
  const documents = [];
  for (const [set, mappedSections] of Object.entries(mapping.sets)) {
    for (const section of SECTIONS) {
      ensure(mappedSections[section], `${set} ${section}: section absent from mapping`);
      const filePath = path.join(
        rootDir,
        'assets',
        'questions',
        section,
        set,
        `${section}-${set}.md`
      );
      ensure(fs.existsSync(filePath), `${set} ${section}: legacy source not found at ${filePath}`);
      const originalMarkdown = fs.readFileSync(filePath, 'utf8');
      const oldDoc = parseExamDocument(section, originalMarkdown, {
        fileName: `${section}-${set}.md`
      });
      const document = {
        set,
        section,
        filePath,
        rootDirectory: rootDir,
        bankDirectory: bankDir,
        oldDoc,
        originalMarkdown
      };
      if (section === 'listening') {
        document.listeningImageAssignments = listeningImages[set];
      }
      const mediaMap = new Map();
      let newMarkdown;
      if (section === 'reading') {
        newMarkdown = renderReading(document, mappedSections.reading, canonicalLoader.load);
      } else if (section === 'listening') {
        newMarkdown = renderListening(
          document,
          mappedSections.listening,
          canonicalLoader.load,
          mediaMap
        );
      } else if (section === 'writing') {
        newMarkdown = renderWriting(
          document,
          mappedSections.writing,
          canonicalLoader.load,
          mediaMap,
          bankDir
        );
      } else {
        newMarkdown = renderSpeaking(
          document,
          mappedSections.speaking,
          canonicalLoader.load,
          mediaMap
        );
      }
      const newDoc = parseExamDocument(section, newMarkdown, { fileName: `${section}-${set}.md` });
      documents.push({
        ...document,
        newMarkdown,
        newDoc,
        mediaCopies: [...mediaMap.values()]
      });
    }
  }
  loadMappingForDocument.set(rootDir, mapping);
  return {
    rootDirectory: rootDir,
    bankDirectory: bankDir,
    mapping,
    documents,
    loadCanonical: canonicalLoader.load
  };
}

function structureOf(doc) {
  return {
    id: doc.id,
    tpoId: doc.tpoId,
    section: doc.section,
    title: doc.title,
    modules: doc.modules.map(module => ({
      id: module.id,
      number: module.number,
      title: module.title,
      tasks: module.tasks.map(task => ({
        id: task.id,
        number: task.number,
        title: task.title,
        type: task.type,
        questionRange: task.questionRange ?? null,
        questions: task.questions.map(question => ({
          id: question.id,
          number: question.number,
          type: question.type
        }))
      }))
    }))
  };
}

function questionId(question) {
  return question.id;
}

function assertSameQuestions(oldTask, newTask, context) {
  const oldQuestions = oldTask.questions;
  const newQuestions = newTask.questions;
  ensure(oldQuestions.length === newQuestions.length, `${context}: question count changed`);
  for (const [index, oldQuestion] of oldQuestions.entries()) {
    const newQuestion = newQuestions[index];
    ensure(
      newQuestion.id === oldQuestion.id &&
        newQuestion.number === oldQuestion.number &&
        newQuestion.type === oldQuestion.type,
      `${context}: question ${index + 1} id/number/type changed from ${oldQuestion.id}/${oldQuestion.number}/${oldQuestion.type} to ${newQuestion.id}/${newQuestion.number}/${newQuestion.type}`
    );
  }
  ensure(
    JSON.stringify(oldTask.questionRange ?? null) === JSON.stringify(newTask.questionRange ?? null),
    `${context}: questionRange changed`
  );
}

/**
 * The only allowed structural delta is the approved 2026-05-24 reading
 * correction. Every other task keeps its parsed structure, question ids and
 * questionRange. The corrected module is allowed to shift following numbers.
 */
export function verifyRenderedStructure(oldDoc, newDoc, set, section) {
  const oldStructure = structureOf(oldDoc);
  const newStructure = structureOf(newDoc);
  ensure(oldStructure.id === newStructure.id, `${set} ${section}: document id changed`);
  ensure(oldStructure.tpoId === newStructure.tpoId, `${set} ${section}: tpoId changed`);
  ensure(oldStructure.section === newStructure.section, `${set} ${section}: section changed`);
  ensure(oldStructure.title === newStructure.title, `${set} ${section}: title changed`);
  ensure(
    oldStructure.modules.length === newStructure.modules.length,
    `${set} ${section}: module count changed`
  );
  for (const [moduleIndex, oldModule] of oldDoc.modules.entries()) {
    const newModule = newDoc.modules[moduleIndex];
    const context = `${set} ${section} module ${oldModule.number}`;
    ensure(
      newModule.id === oldModule.id &&
        newModule.number === oldModule.number &&
        newModule.title === oldModule.title,
      `${context}: module identity changed`
    );
    ensure(newModule.tasks.length === oldModule.tasks.length, `${context}: task count changed`);
    const correctionsInModule = QUESTION_COUNT_CORRECTIONS.filter(
      correction =>
        correction.set === set &&
        correction.section === section &&
        correction.module === oldModule.number
    );
    let nextNumber = oldModule.tasks[0]?.questionRange?.[0] ?? 1;
    for (const [taskIndex, oldTask] of oldModule.tasks.entries()) {
      const newTask = newModule.tasks[taskIndex];
      const taskContext = `${context} task ${oldTask.number}`;
      ensure(newTask.id === oldTask.id, `${taskContext}: task id changed`);
      ensure(newTask.number === oldTask.number, `${taskContext}: task number changed`);
      ensure(newTask.title === oldTask.title, `${taskContext}: task title changed`);
      ensure(newTask.type === oldTask.type, `${taskContext}: task type changed`);
      const approvedCorrection =
        CORRECTIONS.get(
          correctionKey({ set, section, module: oldModule.number, task: oldTask.number })
        ) || null;
      if (approvedCorrection) {
        ensure(
          newTask.questions.length === oldTask.questions.length ||
            newTask.questions.length === approvedCorrection.canonicalQuestionCount,
          `${taskContext}: invalid approved correction count`
        );
      } else {
        ensure(
          newTask.questions.length === oldTask.questions.length,
          `${taskContext}: question count changed without owner approval`
        );
      }
      if (section === 'reading') {
        const count = newTask.questions.length;
        const expectedRange = [nextNumber, nextNumber + count - 1];
        ensure(
          JSON.stringify(newTask.questionRange) === JSON.stringify(expectedRange),
          `${taskContext}: generated reading range is not sequential (${JSON.stringify(newTask.questionRange)} vs ${JSON.stringify(expectedRange)})`
        );
        const rangeUnchanged =
          JSON.stringify(oldTask.questionRange) === JSON.stringify(newTask.questionRange) &&
          oldTask.questions.length === newTask.questions.length;
        if (rangeUnchanged) {
          assertSameQuestions(oldTask, newTask, taskContext);
        } else {
          ensure(
            correctionsInModule.length > 0 && oldModule.number === correctionsInModule[0].module,
            `${taskContext}: reading question numbering changed without owner approval`
          );
          for (const [index, newQuestion] of newTask.questions.entries()) {
            ensure(
              newQuestion.number === expectedRange[0] + index,
              `${taskContext}: question ${index + 1} number is not sequential`
            );
            const expectedId = `${newModule.id}-${newTask.id}-q${newQuestion.number}`;
            ensure(
              newQuestion.id === expectedId,
              `${taskContext}: question id ${newQuestion.id} should be ${expectedId}`
            );
            const oldQuestion = oldTask.questions[index];
            if (oldQuestion)
              ensure(
                newQuestion.type === oldQuestion.type,
                `${taskContext}: question ${index + 1} type changed`
              );
          }
        }
        nextNumber = expectedRange[1] + 1;
      } else {
        ensure(
          newTask.questions.length === oldTask.questions.length,
          `${taskContext}: question count changed`
        );
        assertSameQuestions(oldTask, newTask, taskContext);
      }
    }
  }
}

function verifyOptionsAndAnswer(actual, expected, context) {
  ensure(
    normalizeContentText(actual.prompt) === normalizeContentText(expected.prompt),
    `${context}: prompt/transcript differs`
  );
  ensure(Array.isArray(actual.options), `${context}: options missing`);
  ensure(
    actual.options.length === expected.options.length,
    `${context}: option count differs (${actual.options.length} vs ${expected.options.length})`
  );
  for (const [index, expectedOption] of expected.options.entries()) {
    const option = actual.options[index];
    ensure(option.label === expectedOption.label, `${context}: option ${index + 1} label differs`);
    ensure(
      normalizeContentText(option.text) === normalizeContentText(expectedOption.text),
      `${context}: option ${expectedOption.label} text differs`
    );
  }
  ensure(
    typeof actual.answer === 'string' && actual.answer.trim() !== '',
    `${context}: answer is missing`
  );
  ensure(
    actual.answer.trim() === String(expected.answer).trim(),
    `${context}: answer differs (${JSON.stringify(actual.answer)} vs ${JSON.stringify(expected.answer)})`
  );
}

function verifyReadingContent(document, mappingSection, loadCanonical) {
  assertSameKeys(expectedReadingKeys(document.newDoc), mappingSection, `${document.set} reading`);
  for (const module of document.newDoc.modules) {
    for (const task of module.tasks) {
      const key = `${module.number}|${task.number}`;
      const canonicalId = mappingSection[key];
      ensure(
        typeof canonicalId === 'string',
        `${document.set} reading ${key}: expected one canonical id`
      );
      const canonical = loadCanonical(canonicalId);
      const context = `${document.set} reading ${key} (${canonicalId})`;
      const content = canonical.content;
      if (task.type === 'complete-words') {
        ensure(content.kind === 'complete-words', `${context}: mapping points to ${content.kind}`);
        ensure(
          normalizeContentText(task.passage) === normalizeContentText(content.passage),
          `${context}: passage differs`
        );
        ensure(
          task.questions.length === content.answers.length,
          `${context}: expected ${content.answers.length} blanks, got ${task.questions.length}`
        );
        for (const [index, question] of task.questions.entries()) {
          ensure(
            question.answer === content.answers[index],
            `${context}: blank ${index + 1} answer differs (${JSON.stringify(question.answer)} vs ${JSON.stringify(content.answers[index])})`
          );
          ensure(
            question.options.length === 0,
            `${context}: complete-words unexpectedly has options`
          );
          ensure(
            normalizeContentText(question.prompt) ===
              normalizeContentText(content.questions[index].prompt),
            `${context}: blank ${index + 1} prompt differs`
          );
        }
      } else {
        const prefix = canonicalId.split('-')[0];
        ensure(
          (prefix === 'ac' && content.kind === 'reading-academic') ||
            (prefix === 'dl' && content.kind === 'reading-daily-life'),
          `${context}: unexpected canonical kind ${content.kind}`
        );
        if (prefix === 'ac')
          ensure(task.type === 'academic-passage', `${context}: legacy task is ${task.type}`);
        else
          ensure(
            !['academic-passage', 'complete-words'].includes(task.type),
            `${context}: legacy task is ${task.type}`
          );
        ensure(
          normalizeContentText(task.passage) === normalizeContentText(content.passage),
          `${context}: passage differs`
        );
        ensure(
          task.questions.length === content.questions.length,
          `${context}: expected ${content.questions.length} questions, got ${task.questions.length}`
        );
        for (const [index, question] of task.questions.entries()) {
          verifyOptionsAndAnswer(
            question,
            content.questions[index],
            `${context} question ${index + 1}`
          );
        }
      }
    }
  }
}

function verifyListeningContent(document, mappingSection, loadCanonical) {
  assertSameKeys(
    expectedListeningKeys(document.newDoc),
    mappingSection,
    `${document.set} listening`
  );
  for (const module of document.newDoc.modules) {
    for (const task of module.tasks) {
      const key = `${module.number}|${task.number}`;
      const canonicalIds = mappingSection[key];
      ensure(
        Array.isArray(canonicalIds) && canonicalIds.length === task.questions.length,
        `${document.set} listening ${key}: mapping length differs from ${task.questions.length} questions`
      );
      if (task.type === 'listen-response') {
        ensure(task.image == null, `${document.set} listening ${key}: unexpected task-level image`);
        for (const [index, question] of task.questions.entries()) {
          const canonical = loadCanonical(canonicalIds[index]);
          const context = `${document.set} listening ${key} question ${index + 1} (${canonical.id})`;
          ensure(
            canonical.kind === 'listen-response',
            `${context}: mapping points to ${canonical.kind}`
          );
          ensure(
            canonical.content.questions.length === 1,
            `${context}: canonical listen-response has ${canonical.content.questions.length} questions`
          );
          const contentQuestion = canonical.content.questions[0];
          ensure(
            question.prompt === '' && question.transcript === contentQuestion.prompt,
            `${context}: transcript differs`
          );
          ensure(
            question.options.length === contentQuestion.options.length,
            `${context}: option count differs`
          );
          for (const [optionIndex, expectedOption] of contentQuestion.options.entries()) {
            const option = question.options[optionIndex];
            ensure(
              option.label === expectedOption.label,
              `${context}: option ${optionIndex + 1} label differs`
            );
            ensure(
              normalizeContentText(option.text) === normalizeContentText(expectedOption.text),
              `${context}: option ${expectedOption.label} differs`
            );
          }
          ensure(question.answer === contentQuestion.answer, `${context}: answer differs`);
          const expectedMedia = mediaNameFor(
            document.rootDirectory,
            document.filePath,
            canonical.id,
            'audio',
            canonical.content.audio
          );
          ensure(
            question.media?.file === expectedMedia,
            `${context}: media.file ${question.media?.file} should be ${expectedMedia}`
          );
          const expectedImage = listeningImageAssetName(
            document.listeningImageAssignments[
              listeningImageSlotKey(module.number, task.number, question.number)
            ]
          );
          ensure(
            question.image === expectedImage,
            `${context}: question image ${question.image} should be ${expectedImage}`
          );
        }
      } else {
        const canonical = loadCanonical(canonicalIds[0]);
        const context = `${document.set} listening ${key} (${canonical.id})`;
        ensure(
          canonicalIds.every(id => id === canonical.id),
          `${context}: one listening task maps to several canonical ids`
        );
        const expectedKind = listeningKindForTaskType(task.type);
        ensure(
          canonical.kind === expectedKind,
          `${context}: canonical kind ${canonical.kind} does not match legacy ${task.type}`
        );
        ensure(
          normalizeContentText(task.transcript) ===
            normalizeContentText(canonical.content.transcript),
          `${context}: task transcript differs`
        );
        const expectedImage = listeningImageAssetName(
          document.listeningImageAssignments[listeningImageSlotKey(module.number, task.number)]
        );
        ensure(
          task.image === expectedImage,
          `${context}: task image ${task.image} should be ${expectedImage}`
        );
        ensure(
          task.subtitle == null,
          `${context}: regenerated listening task unexpectedly has a subtitle`
        );
        ensure(
          task.questions.length === canonical.content.questions.length,
          `${context}: expected ${canonical.content.questions.length} questions, got ${task.questions.length}`
        );
        const expectedMedia = mediaNameFor(
          document.rootDirectory,
          document.filePath,
          canonical.id,
          'audio',
          canonical.content.audio
        );
        ensure(
          task.media?.file === expectedMedia,
          `${context}: task media.file ${task.media?.file} should be ${expectedMedia}`
        );
        for (const [index, question] of task.questions.entries()) {
          verifyOptionsAndAnswer(
            question,
            canonical.content.questions[index],
            `${context} question ${index + 1}`
          );
          ensure(
            question.media?.file === expectedMedia,
            `${context} question ${index + 1}: media.file ${question.media?.file} should be ${expectedMedia}`
          );
          ensure(
            question.image === expectedImage,
            `${context} question ${index + 1}: question image ${question.image} should inherit ${expectedImage}`
          );
        }
      }
    }
  }
}

function verifyWritingContent(document, mappingSection, loadCanonical) {
  const oldTasks = document.newDoc.modules.flatMap(module => module.tasks);
  assertSameKeys(expectedWritingKeys(document.newDoc), mappingSection, `${document.set} writing`);
  for (const task of oldTasks) {
    for (const legacyQuestion of task.questions) {
      const key = writingKey(task.type, legacyQuestion.number);
      const canonical = loadCanonical(mappingSection[key]);
      const context = `${document.set} writing ${key} (${canonical.id})`;
      const content = canonical.content;
      ensure(
        Array.isArray(legacyQuestion.options) && legacyQuestion.options.length === 0,
        `${context}: writing should have no options`
      );
      if (task.type === 'build-sentence') {
        ensure(content.kind === 'build-sentence', `${context}: canonical kind is ${content.kind}`);
        ensure(legacyQuestion.prompt === content.speakerB, `${context}: Speaker B differs`);
        ensure(legacyQuestion.speakerA === content.speakerA, `${context}: Speaker A differs`);
        ensure(
          JSON.stringify(legacyQuestion.candidates) === JSON.stringify(content.candidates),
          `${context}: candidates differ`
        );
        ensure(legacyQuestion.answer === content.answer, `${context}: answer differs`);
        for (const [role, field, legacyField] of [
          ['speaker-a', 'speaker_a_image', 'speakerAImage'],
          ['speaker-b', 'speaker_b_image', 'speakerBImage']
        ]) {
          const source = writingAvatarSource(
            document.bankDirectory,
            canonical.data[field],
            `${context} ${field}`
          );
          const expected = mediaNameFor(
            document.rootDirectory,
            document.filePath,
            canonical.id,
            role,
            source
          );
          ensure(
            legacyQuestion[legacyField] === expected,
            `${context}: ${legacyField} ${legacyQuestion[legacyField]} should be ${expected}`
          );
        }
      } else if (task.type === 'write-email') {
        ensure(content.kind === 'write-email', `${context}: canonical kind is ${content.kind}`);
        ensure(
          legacyQuestion.prompt === content.scenario &&
            legacyQuestion.identity === content.scenario,
          `${context}: scenario differs`
        );
        ensure(legacyQuestion.to === content.to, `${context}: recipient differs`);
        ensure(legacyQuestion.subject === content.subject, `${context}: subject differs`);
        ensure(
          JSON.stringify(legacyQuestion.requirements) === JSON.stringify(content.requirements),
          `${context}: requirements differ`
        );
        ensure(legacyQuestion.students.length === 0, `${context}: unexpected students`);
      } else {
        ensure(
          content.kind === 'academic-discussion',
          `${context}: canonical kind is ${content.kind}`
        );
        ensure(
          legacyQuestion.prompt === content.professor &&
            legacyQuestion.professor === content.professor,
          `${context}: professor text differs`
        );
        ensure(legacyQuestion.subject === content.subject, `${context}: subject differs`);
        ensure(legacyQuestion.instructor === content.instructor, `${context}: instructor differs`);
        ensure(
          JSON.stringify(legacyQuestion.requirements) === JSON.stringify(content.requirements),
          `${context}: requirements differ`
        );
        ensure((legacyQuestion.hint || '') === content.hint, `${context}: hint differs`);
        ensure(
          legacyQuestion.students.length === content.students.length,
          `${context}: student count differs`
        );
        for (const [index, student] of legacyQuestion.students.entries()) {
          const expectedStudent = content.students[index];
          ensure(
            student.name === expectedStudent.name && student.text === expectedStudent.text,
            `${context}: student ${index + 1} differs`
          );
          const role = index === 0 ? 'student-a' : 'student-b';
          const field = index === 0 ? 'student_a_image' : 'student_b_image';
          const source = writingAvatarSource(
            document.bankDirectory,
            canonical.data[field],
            `${context} ${field}`
          );
          const expected = mediaNameFor(
            document.rootDirectory,
            document.filePath,
            canonical.id,
            role,
            source
          );
          ensure(
            student.image === expected,
            `${context}: student ${index + 1} image ${student.image} should be ${expected}`
          );
        }
        const professorSource = writingAvatarSource(
          document.bankDirectory,
          canonical.data.professor_image,
          `${context} professor_image`
        );
        const expectedProfessor = mediaNameFor(
          document.rootDirectory,
          document.filePath,
          canonical.id,
          'professor',
          professorSource
        );
        ensure(
          legacyQuestion.professorImage === expectedProfessor,
          `${context}: professorImage ${legacyQuestion.professorImage} should be ${expectedProfessor}`
        );
      }
    }
  }
}

function verifySpeakingContent(document, mappingSection, loadCanonical) {
  const usedKeys = [];
  for (const module of document.newDoc.modules) {
    for (const task of module.tasks) {
      const key = speakingKey(task, mappingSection, `${document.set} speaking`);
      usedKeys.push(key);
      const canonical = loadCanonical(mappingSection[key]);
      const context = `${document.set} speaking ${key} (${canonical.id})`;
      ensure(
        canonical.kind === task.type,
        `${context}: canonical kind ${canonical.kind} does not match ${task.type}`
      );
      ensure(
        task.questions.length === canonical.content.rows.length,
        `${context}: expected ${canonical.content.rows.length} rows, got ${task.questions.length}`
      );
      ensure(
        task.scenario.title === canonical.content.scenario,
        `${context}: scenario title differs`
      );
      const expectedScenario = mediaNameFor(
        document.rootDirectory,
        document.filePath,
        canonical.id,
        'scenario',
        canonical.content.image
      );
      ensure(
        task.scenario.image === expectedScenario,
        `${context}: scenario_image ${task.scenario.image} should be ${expectedScenario}`
      );
      ensure(
        task.image === null,
        `${context}: regenerated speaking task should not attach a separate task image`
      );
      for (const [index, question] of task.questions.entries()) {
        const row = canonical.content.rows[index];
        ensure(
          question.transcript === row.transcript && question.prompt === row.transcript,
          `${context} question ${index + 1}: transcript differs`
        );
        const expectedAudio = mediaNameFor(
          document.rootDirectory,
          document.filePath,
          canonical.id,
          `q${question.number}-audio`,
          row.audio
        );
        ensure(
          question.media?.file === expectedAudio,
          `${context} question ${question.number}: media.file ${question.media?.file} should be ${expectedAudio}`
        );
        const expectedImage = row.image
          ? mediaNameFor(
              document.rootDirectory,
              document.filePath,
              canonical.id,
              `q${question.number}-image`,
              row.image
            )
          : expectedScenario;
        ensure(
          question.image === expectedImage,
          `${context} question ${question.number}: image ${question.image} should be ${expectedImage}`
        );
      }
    }
  }
  assertSameKeys(usedKeys, mappingSection, `${document.set} speaking`);
}

/** Verify actual generated source against canonical content. No task is exempt. */
export function verifyDocumentContent(document, loadCanonical) {
  ensure(
    verifyRenderedStructure(document.oldDoc, document.newDoc, document.set, document.section) ===
      undefined,
    'structure check failed'
  );
  const mapped = mappingFor(document);
  if (document.section === 'reading') verifyReadingContent(document, mapped, loadCanonical);
  else if (document.section === 'listening')
    verifyListeningContent(document, mapped, loadCanonical);
  else if (document.section === 'writing') verifyWritingContent(document, mapped, loadCanonical);
  else verifySpeakingContent(document, mapped, loadCanonical);
}

function mappingFor(document) {
  const mapping = loadMappingForDocument.get(document.rootDirectory);
  ensure(mapping, `mapping not loaded for ${document.rootDirectory}`);
  return mapping.sets[document.set][document.section];
}
const loadMappingForDocument = new Map();

function prepareMappingFor(plan) {
  loadMappingForDocument.set(plan.rootDirectory, plan.mapping);
}

function questionCounts(documents) {
  return documents.reduce(
    (total, document) =>
      total +
      (Array.isArray(document.questions)
        ? document.questions.length
        : document.modules.reduce(
            (sum, module) =>
              sum + module.tasks.reduce((taskSum, task) => taskSum + task.questions.length, 0),
            0
          )),
    0
  );
}

function documentMetadata(document) {
  return {
    id: document.id,
    tpoId: document.tpoId,
    section: document.section,
    title: document.title
  };
}

function summarizeDocument(document) {
  return {
    ...documentMetadata(document),
    questionCount: questionCounts([document]),
    modules: document.modules.map(module => ({
      number: module.number,
      title: module.title,
      tasks: module.tasks.map(task => ({
        id: task.id,
        number: task.number,
        title: task.title,
        type: task.type,
        questionCount: task.questions.length,
        questionRange: task.questionRange ?? null,
        questionIdsHash: hashText(task.questions.map(questionId).join('\n'))
      }))
    }))
  };
}

/**
 * Capture the pre-sync structure (module/task ids, question counts, ranges and
 * an answer-id fingerprint) before the tracked Markdown is regenerated.
 */
export function buildBaseline({ rootDirectory = ROOT_DIRECTORY } = {}) {
  const rootDir = path.resolve(rootDirectory);
  const mapping = loadMapping(rootDir);
  const sets = {};
  for (const [set, mappedSections] of Object.entries(mapping.sets)) {
    sets[set] = {};
    for (const section of SECTIONS) {
      ensure(mappedSections[section], `${set} ${section}: section absent from mapping`);
      const filePath = path.join(
        rootDir,
        'assets',
        'questions',
        section,
        set,
        `${section}-${set}.md`
      );
      const markdown = fs.readFileSync(filePath, 'utf8');
      const document = parseExamDocument(section, markdown, { fileName: `${section}-${set}.md` });
      sets[set][section] = summarizeDocument(document);
    }
  }
  return { schemaVersion: 1, bank: mapping.bank, sets };
}

function verifyQuestionHash(task, actualTask, context) {
  const actualHash = hashText(actualTask.questions.map(questionId).join('\n'));
  ensure(
    actualHash === task.questionIdsHash,
    `${context}: question ids or their order changed from the pre-sync baseline`
  );
}

/** Verify dates/sections/modules/tasks/counts and answer ids against the saved baseline. */
export function verifyBaseline(plan, baseline) {
  ensure(baseline.schemaVersion === 1, 'unsupported baseline schemaVersion');
  const expectedSets = Object.keys(plan.mapping.sets);
  ensure(
    JSON.stringify(Object.keys(baseline.sets)) === JSON.stringify(expectedSets),
    'baseline set list differs from mapping'
  );
  ensure(expectedSets.length === 58, `expected 58 dates/sets, got ${expectedSets.length}`);
  for (const set of expectedSets) {
    for (const section of SECTIONS) {
      ensure(baseline.sets[set][section], `baseline missing ${set} ${section}`);
    }
  }
  const actualByKey = new Map(
    plan.documents.map(document => [`${document.set}|${document.section}`, document.newDoc])
  );
  for (const set of expectedSets) {
    for (const section of SECTIONS) {
      const expected = baseline.sets[set][section];
      const actual = actualByKey.get(`${set}|${section}`);
      ensure(actual, `missing current source for ${set} ${section}`);
      const context = `${set} ${section}`;
      ensure(actual.section === section, `${context}: section changed`);
      ensure(actual.title === expected.title, `${context}: title changed from baseline`);
      ensure(actual.tpoId === expected.tpoId, `${context}: tpoId changed from baseline`);
      ensure(
        actual.modules.length === expected.modules.length,
        `${context}: module count changed from baseline`
      );
      let baselineQuestions = 0;
      let actualQuestions = 0;
      let moduleHasCorrections = false;
      for (const [moduleIndex, expectedModule] of expected.modules.entries()) {
        const actualModule = actual.modules[moduleIndex];
        ensure(
          actualModule.number === expectedModule.number &&
            actualModule.title === expectedModule.title,
          `${context}: module ${expectedModule.number} number/title changed`
        );
        ensure(
          actualModule.tasks.length === expectedModule.tasks.length,
          `${context} module ${expectedModule.number}: task count changed from baseline`
        );
        const corrections = QUESTION_COUNT_CORRECTIONS.filter(
          correction =>
            correction.set === set &&
            correction.section === section &&
            correction.module === expectedModule.number
        );
        moduleHasCorrections = corrections.length > 0;
        let nextReadingNumber = expectedModule.tasks[0]?.questionRange?.[0] ?? 1;
        for (const [taskIndex, expectedTask] of expectedModule.tasks.entries()) {
          const actualTask = actualModule.tasks[taskIndex];
          const taskContext = `${context} module ${expectedModule.number} task ${expectedTask.number} (${expectedTask.id})`;
          ensure(
            actualTask.id === expectedTask.id,
            `${taskContext}: task id changed from baseline`
          );
          ensure(
            actualTask.number === expectedTask.number,
            `${taskContext}: task number changed from baseline`
          );
          ensure(
            actualTask.title === expectedTask.title,
            `${taskContext}: task title changed from baseline`
          );
          ensure(
            actualTask.type === expectedTask.type,
            `${taskContext}: task type changed from baseline`
          );
          baselineQuestions += expectedTask.questionCount;
          actualQuestions += actualTask.questions.length;
          const correction = CORRECTIONS.get(
            correctionKey({
              set,
              section,
              module: expectedModule.number,
              task: expectedTask.number
            })
          );
          const expectedCount =
            expectedTask.questionCount +
            (correction ? correction.canonicalQuestionCount - correction.legacyQuestionCount : 0);
          ensure(
            actualTask.questions.length === expectedCount,
            `${taskContext}: question count ${actualTask.questions.length} differs from expected ${expectedCount}`
          );
          let expectedRange = expectedTask.questionRange;
          if (section === 'reading') {
            expectedRange = [nextReadingNumber, nextReadingNumber + expectedCount - 1];
            nextReadingNumber = expectedRange[1] + 1;
          }
          ensure(
            JSON.stringify(actualTask.questionRange ?? null) ===
              JSON.stringify(expectedRange ?? null),
            `${taskContext}: questionRange ${JSON.stringify(actualTask.questionRange)} differs from expected ${JSON.stringify(expectedRange)}`
          );
          const unchanged =
            JSON.stringify(actualTask.questionRange ?? null) ===
              JSON.stringify(expectedTask.questionRange ?? null) &&
            actualTask.questions.length === expectedTask.questionCount;
          if (unchanged) {
            verifyQuestionHash(expectedTask, actualTask, taskContext);
          } else {
            ensure(
              corrections.length > 0,
              `${taskContext}: numbering/count changed outside an approved correction`
            );
          }
        }
      }
      if (!moduleHasCorrections) {
        ensure(
          actualQuestions === baselineQuestions,
          `${context}: total question count changed from baseline`
        );
      }
    }
  }
  return true;
}

function sha256File(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function verifyMedia(plan) {
  let bytes = 0;
  const names = new Set();
  for (const document of plan.documents) {
    for (const media of document.mediaCopies) {
      names.add(media.relativePath);
      ensure(fs.existsSync(media.to), `synced media missing: ${media.relativePath}`);
      const source = fs.statSync(media.from);
      const target = fs.statSync(media.to);
      bytes += source.size;
      ensure(
        target.isFile() && target.size === source.size,
        `synced media size differs: ${media.relativePath}`
      );
      ensure(
        sha256File(media.from) === sha256File(media.to),
        `synced media content differs: ${media.relativePath}`
      );
    }
  }
  return { files: names.size, bytes };
}

/**
 * Full post-sync check. It is idempotent: the current legacy sources must
 * already be exactly what the canonical bank renders. No question is skipped.
 */
export function verifyQuestionBankSync({
  rootDirectory = ROOT_DIRECTORY,
  bankDirectory = DEFAULT_BANK_DIRECTORY,
  baseline
} = {}) {
  const plan = buildSyncPlan({ rootDirectory, bankDirectory });
  prepareMappingFor(plan);
  const baselineFile =
    baseline ||
    readJson(path.join(plan.rootDirectory, 'scripts', 'question-bank-sync-baseline.json'));
  verifyBaseline(plan, baselineFile);
  for (const document of plan.documents) {
    ensure(
      document.newMarkdown === document.originalMarkdown,
      `${document.set} ${document.section}: tracked source is not in sync with canonical bank`
    );
    verifyDocumentContent(document, plan.loadCanonical);
  }
  const media = verifyMedia(plan);
  const counts = {
    dates: Object.keys(plan.mapping.sets).length,
    documents: plan.documents.length,
    canonicalItemsReferenced: new Set(
      plan.documents.flatMap(document => collectCanonicalIds(document, plan.mapping))
    ).size,
    questions: questionCounts(plan.documents.map(document => document.newDoc)),
    baselineModuleTasks: plan.documents.reduce(
      (total, document) =>
        total + document.newDoc.modules.reduce((sum, module) => sum + module.tasks.length, 0),
      0
    ),
    mediaFiles: media.files,
    mediaBytes: media.bytes
  };
  return { plan, counts, corrections: QUESTION_COUNT_CORRECTIONS, baseline: baselineFile };
}

function collectCanonicalIds(document, mapping) {
  const sectionMap = mapping.sets[document.set][document.section];
  const values = Object.values(sectionMap).flat();
  return values.filter(value => typeof value === 'string');
}

/** Render, validate and optionally write the regenerated legacy Markdown and copied media. */
export function syncQuestionBank({
  rootDirectory = ROOT_DIRECTORY,
  bankDirectory = DEFAULT_BANK_DIRECTORY,
  write = false
} = {}) {
  const plan = buildSyncPlan({ rootDirectory, bankDirectory });
  prepareMappingFor(plan);
  for (const document of plan.documents) verifyDocumentContent(document, plan.loadCanonical);
  const beforeCounts = questionCounts(plan.documents.map(document => document.oldDoc));
  const afterCounts = questionCounts(plan.documents.map(document => document.newDoc));
  let changedSources = 0;
  let copiedMedia = 0;
  const mediaBytes = plan.documents.reduce(
    (total, document) =>
      total + document.mediaCopies.reduce((sum, media) => sum + fs.statSync(media.from).size, 0),
    0
  );
  if (write) {
    for (const document of plan.documents) {
      if (document.originalMarkdown !== document.newMarkdown) {
        fs.writeFileSync(document.filePath, document.newMarkdown, 'utf8');
        changedSources += 1;
      }
      const destinationDirectory = path.dirname(document.filePath);
      fs.mkdirSync(destinationDirectory, { recursive: true });
      for (const media of document.mediaCopies) {
        fs.mkdirSync(path.dirname(media.to), { recursive: true });
        fs.copyFileSync(media.from, media.to);
        copiedMedia += 1;
      }
    }
  }
  return {
    plan,
    written: write,
    changedSources,
    copiedMedia,
    mediaBytes,
    beforeQuestions: beforeCounts,
    afterQuestions: afterCounts,
    corrections: QUESTION_COUNT_CORRECTIONS
  };
}

function runCli(args) {
  const command = args[0];
  if (command === '--check' && args.length === 1) {
    const result = verifyQuestionBankSync();
    console.log(JSON.stringify({ verified: true, ...result.counts }, null, 2));
    return;
  }
  if (command === '--write' && args.length === 1) {
    const result = syncQuestionBank({ write: true });
    const verified = verifyQuestionBankSync();
    console.log(
      JSON.stringify(
        {
          synced: true,
          documents: result.plan.documents.length,
          changedSources: result.changedSources,
          copiedMedia: result.copiedMedia,
          ...verified.counts
        },
        null,
        2
      )
    );
    return;
  }
  throw new Error('Usage: node scripts/question-bank-sync.js --write | --check');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    runCli(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
