/* In ra từng đoạn text (segment) của mục 2 "Xem và nghe cách ghép", bỏ trùng, mỗi dòng một đoạn.
 * scripts/generate_phonics_audio.py gọi file này để tạo MP3 cho từng đoạn đó.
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
const { buildSpelling, buildToneSpelling } = readModule('frontend/src/lib/phonics-spelling.ts');
const segments = new Set();
for (const lesson of Object.values(lessons)) {
  const sounds = lesson.step1?.sounds ?? [];
  for (const example of lesson.step2?.examples ?? []) {
    const spelling = example.parts
      ? buildSpelling(example.parts[0], example.result)
      : buildToneSpelling(example.base || sounds[0]?.readAs || '', example.tone || '', example.result);
    for (const segment of spelling.segments) {
      if (segment.text) {
        segments.add(segment.text);
      }
    }
  }
}
process.stdout.write([...segments].join('\n') + '\n');
