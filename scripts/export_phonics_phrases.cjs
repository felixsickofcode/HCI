/* In ra các câu đánh vần ở mục 2 "Xem và nghe cách ghép", mỗi dòng một câu.
 * scripts/generate_phonics_audio.py gọi file này để tạo MP3 cho các câu đó.
 * Công thức phải khớp với runBlendingExample trong
 * frontend/src/screens/PhonicsPractice/usePhonicsLessonState.ts.
 * Run: node scripts/export_phonics_phrases.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'frontend/node_modules/typescript'));

function readModule(relative) {
  const filename = path.join(root, relative);
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require: (name) => {
      if (!name.endsWith('.json')) throw new Error(`Unexpected import: ${name}`);
      return JSON.parse(fs.readFileSync(path.resolve(path.dirname(filename), name), 'utf8'));
    },
  }, { filename });
  return module.exports;
}

const lessons = readModule('frontend/src/data/lessons/allLessons.ts').allPhonicsLessons;
const phrases = new Set();
for (const lesson of Object.values(lessons)) {
  const sounds = lesson.step1?.sounds ?? [];
  for (const example of lesson.step2?.examples ?? []) {
    if (example.parts) {
      const [first, second] = example.parts;
      const firstSound = sounds.find((sound) => sound.symbol === first);
      const secondSound = sounds.find((sound) => sound.symbol === second);
      phrases.add(`${firstSound?.readAs || first}, ${secondSound?.readAs || second}, ${example.result}.`);
    } else {
      const baseText = example.base || sounds[0]?.readAs || '';
      phrases.add(`${baseText} ${example.tone} ${example.result}.`);
    }
  }
}
process.stdout.write([...phrases].join('\n') + '\n');
