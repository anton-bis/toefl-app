import fs from 'node:fs';
import path from 'node:path';
import { generateQuestionContent } from './generate-question-manifest.js';
import { validateExamDocument } from '../src/content/validate.js';

const targets = process.argv.slice(2);
const cc = generateQuestionContent(process.cwd());
const listeningEntries = cc.manifest.entries.filter(entry => entry.section === 'listening');
const entries = targets.length
  ? targets
      .map(target => {
        const entry = listeningEntries.find(item => item.tpoId === target);
        if (!entry) console.log(target, '-> NOT FOUND');
        return entry;
      })
      .filter(Boolean)
  : listeningEntries;
let totalIssues = 0;
for (const entry of entries) {
  const document = JSON.parse(cc.documents.get(entry.documentPath)).document;
  const dir = path.dirname(entry.sourcePath);
  const missingMedia = [];
  let emptyTranscripts = 0;
  const audioRefs = new Set();
  for (const module of document.modules) {
    for (const task of module.tasks) {
      if (task.image && !fs.existsSync(path.join(dir, task.image))) {
        missingMedia.push(`img ${task.image}`);
      }
      if (!task.transcript) emptyTranscripts += 1;
      for (const question of task.questions) {
        if (question.media?.file) audioRefs.add(question.media.file);
      }
    }
  }
  for (const file of audioRefs) {
    if (!fs.existsSync(path.join(dir, file))) missingMedia.push(`audio ${file}`);
  }
  const errors = validateExamDocument(document).errors.length;
  totalIssues += errors + missingMedia.length;
  for (const missing of missingMedia) console.log('  miss', missing);
  const taskCount = document.modules.reduce((sum, module) => sum + module.tasks.length, 0);
  console.log(
    `${entry.tpoId} | tasks ${taskCount} | errors ${errors} | emptyTr ${emptyTranscripts} | missing ${missingMedia.length}`
  );
}
if (totalIssues > 0) process.exitCode = 1;
