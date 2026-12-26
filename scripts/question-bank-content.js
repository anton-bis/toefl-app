import fs from 'node:fs';
import path from 'node:path';

/**
 * Read-only view of the canonical Markdown bank used by the desktop sync.
 * Keeping this parser in the repository makes the sync auditable without
 * importing any of the bank's build scripts (which rewrite the bank).
 */

export function parseBankMarkdown(markdown) {
  const normalized = String(markdown).replace(/\r\n?/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\s*\n?/);
  if (!match) throw new Error('Bank item has no YAML front matter');
  const data = {};
  for (const line of match[1].split('\n')) {
    const field = line.match(/^([a-z_]+):\s*(.*?)\s*$/i);
    if (!field || line.startsWith(' ')) continue;
    const [, key, raw] = field;
    let value = raw;
    if (raw.startsWith('"')) {
      try {
        value = JSON.parse(raw);
      } catch {
        value = raw.slice(1, raw.endsWith('"') ? -1 : undefined);
      }
    } else if (raw.startsWith("'") && raw.endsWith("'")) {
      value = raw.slice(1, -1).replace(/''/g, "'");
    }
    data[key] = value;
  }
  return { data, body: normalized.slice(match[0].length) };
}

export function markdownSections(body) {
  const sections = new Map();
  const regex = /^## (.+?)\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/gm;
  for (const match of body.matchAll(regex)) sections.set(match[1].trim(), match[2]);
  return sections;
}

function section(sections, names, itemId) {
  const name = names.find(candidate => sections.has(candidate));
  if (!name) throw new Error(`${itemId}: missing bank section (${names.join(' / ')})`);
  return sections.get(name);
}

function parseChoiceQuestions(markdown, itemId) {
  const questions = [];
  const regex = /^### (\d+)\.\s+([\s\S]*?)(?=^### \d+\.\s|(?![\s\S]))/gm;
  for (const match of markdown.matchAll(regex)) {
    const lines = match[2].replace(/\n+$/, '').split('\n');
    const answerIndex = lines.findIndex(line => /^\*\*答案[：:]/.test(line.trim()));
    if (answerIndex < 0) throw new Error(`${itemId}: question ${match[1]} has no 答案 line`);
    const answerMatch = lines[answerIndex].trim().match(/^\*\*答案[：:]\s*([\s\S]*?)\s*\*\*$/);
    if (!answerMatch || !answerMatch[1].trim()) {
      throw new Error(`${itemId}: question ${match[1]} has an invalid answer`);
    }
    const answer = answerMatch[1].trim();
    const prompt = [];
    const options = [];
    let current = null;
    for (const raw of lines.slice(0, answerIndex)) {
      const line = raw.trimEnd();
      if (line.trim() === '---') continue;
      const option = line.match(/^([A-D])\.\s*(.*)$/);
      if (option) {
        current = { label: option[1], text: option[2].trim() };
        options.push(current);
      } else if (current) {
        if (line.trim()) current.text = `${current.text}\n${line.trim()}`.trim();
      } else if (line.trim()) {
        prompt.push(line.trim());
      }
    }
    questions.push({
      number: Number(match[1]),
      prompt: prompt.join('\n').trim(),
      options: options.map(option => ({ ...option, id: option.label })),
      answer
    });
  }
  if (questions.length === 0) throw new Error(`${itemId}: no numbered questions found`);
  return questions;
}

function parseBuildSentence(sections, itemId) {
  const prompt = section(sections, ['题目'], itemId);
  const answer = section(sections, ['答案'], itemId).trim();
  const speakerA = prompt.match(/^\*\*Speaker A\*\*[：:]\s*(.+)$/m)?.[1]?.trim();
  const speakerB = prompt.match(/^\*\*Speaker B\*\*[：:]\s*(.+)$/m)?.[1]?.trim();
  const candidatesRaw = prompt.match(/^\*\*Candidates\*\*[：:]\s*(.+)$/m)?.[1]?.trim();
  if (!speakerA || !speakerB || !candidatesRaw) {
    throw new Error(`${itemId}: incomplete Build a Sentence fields`);
  }
  return {
    kind: 'build-sentence',
    speakerA,
    speakerB,
    candidates: candidatesRaw
      .split(/\s+\/\s+/)
      .map(value => value.trim())
      .filter(Boolean),
    answer
  };
}

function tableCells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim());
}

function parseEmail(sections, itemId) {
  const situation = section(sections, ['情境'], itemId);
  const lines = situation.split('\n');
  const firstTable = lines.findIndex(line => line.trim().startsWith('|'));
  const scenario = (firstTable < 0 ? lines : lines.slice(0, firstTable)).join('\n').trim();
  const table = {};
  for (const line of lines.slice(Math.max(0, firstTable))) {
    const cells = tableCells(line);
    if (cells.length >= 2 && !/^-+$/.test(cells[0].replace(/[:\s]/g, ''))) {
      table[cells[0]] = cells.slice(1).join('|').trim();
    }
  }
  const toKey = Object.keys(table).find(key => key.includes('To'));
  const subjectKey = Object.keys(table).find(key => key.includes('Subject'));
  if (!scenario || !toKey || !subjectKey) throw new Error(`${itemId}: incomplete email item`);
  const requirementsText = section(sections, ['Requirements'], itemId);
  return {
    kind: 'write-email',
    scenario,
    to: table[toKey],
    subject: table[subjectKey],
    requirements: requirementsText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('- '))
      .map(line => line.slice(2).trim())
  };
}

function parseDiscussion(sections, itemId, data) {
  const discussion = section(sections, ['讨论'], itemId);
  const messages = [];
  for (const line of discussion.split('\n')) {
    const match = line.trim().match(/^\*\*(.+?)（(.+?)）\*\*[：:]\s*(.+)$/);
    if (match)
      messages.push({ role: match[1].trim(), name: match[2].trim(), text: match[3].trim() });
  }
  const professor = messages.find(message => message.role.startsWith('Professor'));
  const studentA = messages.find(message => message.role === 'Student A');
  const studentB = messages.find(message => message.role === 'Student B');
  if (!professor || !studentA || !studentB)
    throw new Error(`${itemId}: incomplete discussion messages`);
  const requirementsText = section(sections, ['Requirements'], itemId);
  const hint = requirementsText.match(/^\*\*Hint\*\*[：:]\s*(.+)$/m)?.[1]?.trim() || '';
  return {
    kind: 'academic-discussion',
    subject: data.subject || '',
    instructor: data.instructor || professor.name,
    professor: professor.text,
    students: [
      { name: studentA.name, text: studentA.text },
      { name: studentB.name, text: studentB.text }
    ],
    requirements: requirementsText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('- '))
      .map(line => line.slice(2).trim()),
    hint
  };
}

function linkTarget(cell) {
  // Angle-bracket destinations may contain spaces and parentheses.
  const match = cell.match(/\]\((?:<([^>]+)>|([^)]+))\)/);
  return match ? (match[1] || match[2]).trim() : null;
}

function parseSpeaking(sections, itemId, data, bankDirectory, markdownPath) {
  const situation = section(sections, ['情境'], itemId);
  const firstImage = situation.search(/^!\[/m);
  const scenario = (firstImage < 0 ? situation : situation.slice(0, firstImage)).trim();
  const table = section(sections, ['题目'], itemId);
  const rows = [];
  for (const line of table.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const cells = tableCells(line);
    if (!/^\d+$/.test(cells[0] || '')) continue;
    const audioRelative = linkTarget(cells[2] || '');
    if (!audioRelative) throw new Error(`${itemId}: speaking row ${cells[0]} has no audio`);
    const imageRelative = linkTarget(cells[1] || '');
    rows.push({
      number: Number(cells[0]),
      image: imageRelative ? path.resolve(path.dirname(markdownPath), imageRelative) : null,
      audio: path.resolve(path.dirname(markdownPath), audioRelative),
      transcript: (cells[3] || '').replace(/<br\s*\/?>/gi, ' ').trim()
    });
  }
  if (rows.length === 0) throw new Error(`${itemId}: speaking item has no rows`);
  return {
    kind: data.type === 'listen-and-repeat' ? 'listen-repeat' : 'interview',
    scenario: scenario.replace(/\s*\n+\s*/g, ' '),
    image: data.image
      ? path.resolve(path.dirname(markdownPath), data.image)
      : rows.find(row => row.image)?.image
        ? path.resolve(path.dirname(markdownPath), rows.find(row => row.image).image)
        : null,
    rows,
    audioDirectory: data.audio_dir
      ? path.resolve(path.dirname(markdownPath), data.audio_dir)
      : null,
    bankDirectory
  };
}

/**
 * Parse one canonical bank item, following its Markdown body (the authority).
 * `categoryPath` is only informational; all media are resolved against mdPath.
 */
export function parseCanonicalItem(markdown, { markdownPath, bankDirectory, categoryPath = '' }) {
  const { data, body } = parseBankMarkdown(markdown);
  const id = data.id;
  const prefix = id.split('-')[0];
  const sections = markdownSections(body);
  let content;
  if (['cw', 'dl', 'ac'].includes(prefix)) {
    if (prefix === 'cw') {
      const passage = section(sections, ['原文'], id).trim();
      const answersText = section(sections, ['答案'], id);
      const answers = [];
      for (const line of answersText.split('\n')) {
        if (!line.trim().startsWith('|')) continue;
        const cells = tableCells(line);
        if (/^\d+$/.test(cells[0] || '')) answers.push(cells.slice(1).join('|').trim());
      }
      if (answers.length === 0) throw new Error(`${id}: complete-words has no answers`);
      content = {
        kind: 'complete-words',
        passage,
        answers,
        questions: answers.map(answer => ({ answer, prompt: passage, options: [] }))
      };
    } else {
      const passage = section(sections, prefix === 'dl' ? ['材料'] : ['文章'], id).trim();
      const questions = parseChoiceQuestions(section(sections, ['题目与答案'], id), id);
      content = {
        kind: prefix === 'dl' ? 'reading-daily-life' : 'reading-academic',
        passage,
        questions
      };
    }
  } else if (['cr', 'cn', 'an', 'tk'].includes(prefix)) {
    const questions = parseChoiceQuestions(section(sections, ['题目'], id), id);
    const audioRelative = data.audio;
    if (!audioRelative) throw new Error(`${id}: listening item has no audio`);
    content = {
      kind: { cr: 'listen-response', cn: 'conversation', an: 'announcement', tk: 'talk' }[prefix],
      transcript: sections.has('录音文本') ? sections.get('录音文本').trim() : '',
      questions,
      audio: path.resolve(path.dirname(markdownPath), audioRelative)
    };
  } else if (prefix === 'bs') {
    content = parseBuildSentence(sections, id);
  } else if (prefix === 'em') {
    content = parseEmail(sections, id);
  } else if (prefix === 'ad') {
    content = parseDiscussion(sections, id, data);
  } else if (prefix === 'lr' || prefix === 'ti') {
    content = parseSpeaking(sections, id, data, bankDirectory, markdownPath);
  } else {
    throw new Error(`${id}: unsupported canonical bank item type`);
  }
  return { id, data, kind: content.kind, content, markdownPath, categoryPath };
}

export function loadBankIndex(bankDirectory) {
  const indexPath = path.join(bankDirectory, 'index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const items = new Map();
  for (const category of Object.values(index.categories)) {
    for (const item of category.items) {
      const markdownPath = path.join(bankDirectory, category.path, item.file);
      items.set(item.id, {
        id: item.id,
        markdownPath,
        categoryPath: category.path,
        file: item.file
      });
    }
  }
  return items;
}

export function findCanonicalItem(bankDirectory, indexItems, id) {
  const entry = indexItems.get(id);
  if (!entry) throw new Error(`Unknown canonical bank id: ${id}`);
  const markdown = fs.readFileSync(entry.markdownPath, 'utf8');
  return parseCanonicalItem(markdown, {
    markdownPath: entry.markdownPath,
    bankDirectory,
    categoryPath: entry.categoryPath
  });
}
