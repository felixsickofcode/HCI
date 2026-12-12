/* Export the trusted, canonical frontend curriculum for backend grading.
 * Run: node scripts/export_phonics_catalog.cjs [--check | --print-candidates]
 * Uses the frontend's existing TypeScript dependency; installs nothing.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'frontend/node_modules/typescript'));

function readModule(relative) {
  const filename = path.join(root, relative);
  const source = fs.readFileSync(filename, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require: (name) => {
      if (!name.endsWith('.json')) throw new Error(`Unexpected catalog import: ${name}`);
      return JSON.parse(fs.readFileSync(path.resolve(path.dirname(filename), name), 'utf8'));
    },
  }, { filename });
  return module.exports;
}

const lessons = readModule('frontend/src/data/lessons/allLessons.ts').allPhonicsLessons;
const curriculum = readModule('frontend/src/data/lessons/phonicsCurriculum.ts').phonicsCurriculum;
const normalize = (value) => value.normalize('NFC').trim();
const targets = (lesson) => [...new Set([
  ...lesson.step2.examples.map((item) => item.result),
  ...lesson.step3.items.map((item) => item.word),
  ...lesson.step4.items.map((item) => item.answer),
  ...lesson.step1.tones.map((item) => item.example),
].map(normalize))];

// Reviewed selections are targets already taught in each lesson, never distractors.
const selections = {
  'bai-01': ['cà', 'cá', 'cỏ', 'cọ', 'cô'],
  'bai-02': ['lê', 'đỏ', 'dè', 'đơ', 'đá', 'lọ'],
  'bai-03': ['bi', 'hồ', 'gà', 'bí', 'gỗ', 'bà'],
  'bai-04': ['ghe', 'kho', 'ghế', 'gió', 'mẹ', 'khế'],
  'bai-05': ['nho', 'ngô', 'nghe', 'nơ', 'nhà', 'nghỉ'],
  'bai-06': ['phở', 'rổ', 'xe', 'phố', 'quà', 'sẻ'],
  'bai-07': ['tre', 'thỏ', 'trà', 'chợ', 'thơ', 'chú'],
  'bai-08': ['mua', 'trưa', 'múa', 'dừa', 'vở', 'mưa'],
  'bai-09': ['cam', 'đạp', 'tăm', 'mâm', 'cặp', 'nấm'],
  'bai-10': ['tem', 'đêm', 'chim', 'bếp', 'đẹp', 'kịp'],
  'bai-11': ['tiêm', 'thiếp', 'hộp', 'tôm', 'liềm', 'yếm'],
  'bai-12': ['cơm', 'chùm', 'nhuộm', 'bướm', 'búp', 'mướp'],
  'bai-13': ['bàn', 'hát', 'khăn', 'chân', 'mắt', 'đất'],
  'bai-14': ['sen', 'nến', 'chín', 'vịt', 'đèn', 'mít'],
  'bai-15': ['biển', 'viết', 'tiền', 'nón', 'một', 'ngọt'],
  'bai-16': ['sơn', 'bút', 'chuột', 'vườn', 'buồn', 'lướt'],
  'bai-17': ['bảng', 'bác', 'trăng', 'vàng', 'gấc', 'mặc'],
  'bai-18': ['xẻng', 'tiếng', 'sóc', 'bông', 'tiệc', 'cốc'],
  'bai-19': ['rừng', 'chuông', 'trường', 'cúc', 'nước', 'mực'],
  'bai-20': ['xanh', 'sách', 'kênh', 'bình', 'cành', 'kính'],
  'bai-21': ['mai', 'tay', 'mây', 'đồi', 'bơi', 'cây'],
  'bai-22': ['vui', 'chuối', 'túi', 'gửi', 'mèo', 'đậu'],
  'bai-23': ['kêu', 'diều', 'hươu', 'chiều', 'hiểu', 'cừu'],
  'bai-24': ['hoa', 'xòe', 'huệ', 'khuya', 'khỏe', 'thủy'],
  'bai-25': ['toán', 'xuân', 'luật', 'ngoan', 'thoát', 'tuần'],
  'bai-26': ['thuyền', 'tuyết', 'khoác', 'chuyện', 'huýt', 'hoang'],
  'bai-27': ['huỵch', 'hoặc', 'ngoắc', 'quành', 'khách', 'hoảng'],
  'bai-28': ['khoai', 'xoay', 'khuấy', 'ngoại', 'xoài', 'quậy'],
};

if (process.argv.includes('--print-candidates')) {
  for (const [id, lesson] of Object.entries(lessons)) console.log(id, targets(lesson).join(', '));
  process.exit(0);
}

const catalog = {};
for (const chapter of curriculum) {
  for (const entry of chapter.lessons) {
    const lesson = lessons[entry.id];
    if (!lesson) throw new Error(`Missing lesson ${entry.id}`);
    const words = selections[entry.id];
    if (!words || words.length < 4 || words.length > 6 || new Set(words).size !== words.length) {
      throw new Error(`Select 4–6 distinct words for ${entry.id}`);
    }
    const allowed = new Set(targets(lesson));
    words.forEach((word) => { if (!allowed.has(word)) throw new Error(`Not a target: ${entry.id}/${word}`); });
    const withId = (step, value, item) => ({ id: `${step}:${normalize(value)}`, ...item });
    const body = {
      lessonId: entry.id,
      chapterId: chapter.id,
      title: lesson.title,
      step1: {
        sounds: lesson.step1.sounds.map((item) => withId('step1:sound', item.symbol, { symbol: item.symbol })),
        tones: lesson.step1.tones.map((item) => withId('step1:tone', item.name, { name: item.name, example: item.example })),
      },
      step2: { items: lesson.step2.examples.map((item) => withId('step2', item.result, { result: item.result })) },
      step3: { items: lesson.step3.items.map(({ word, consonant, vowel, tone, chips }) => withId('step3', word, { word, consonant, vowel, tone, chips })) },
      step4: { items: lesson.step4.items.map(({ answer, options }) => withId('step4', answer, { answer, options })) },
      step5: { items: words.map((word) => withId('step5', word, { word })) },
    };
    const allIds = [
      ...body.step1.sounds, ...body.step1.tones,
      ...[2, 3, 4, 5].flatMap((step) => body[`step${step}`].items),
    ].map((item) => item.id);
    if (new Set(allIds).size !== allIds.length) throw new Error(`Duplicate item IDs in ${entry.id}`);
    const version = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 20);
    catalog[entry.id] = { ...body, contentVersion: `phonics-${version}` };
  }
}
const output = JSON.stringify(catalog, null, 2) + '\n';
const destination = path.join(root, 'app/data/phonics_word_practice.json');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(destination) || fs.readFileSync(destination, 'utf8').replace(/\r\n/g, '\n') !== output) {
    throw new Error('Backend phonics catalog is stale. Run node scripts/export_phonics_catalog.cjs');
  }
  console.log(`Catalog is current (${Object.keys(catalog).length} lessons).`);
} else {
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, output, 'utf8');
  console.log(`Exported ${Object.keys(catalog).length} lessons.`);
}
