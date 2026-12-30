// يستخدم ملف الأسئلة الكبير إن وُجد، وإلا المؤقت
const fs = require('fs'), path = require('path');
const { normalizeQuestions } = require('../js/picker');
const big = path.join(__dirname, 'who_lied_500_questions.json');
const file = fs.existsSync(big) ? big : path.join(__dirname, 'questions.json');
module.exports = normalizeQuestions(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
console.log(`الأسئلة: ${module.exports.length} من ${path.basename(file)}`);
