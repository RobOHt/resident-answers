import { answerQuestion } from './src/answer/compose';
import { nodeProvider } from './mcp/build';
process.env.RESIDENT_ANSWERS_DATA_URL = 'local';
const fixed = new Date('2026-12-16T19:07:00-05:00');
const dp = nodeProvider(() => fixed);
const qs = [
  'Is City Hall open tomorrow?',
  'Is the Community Center open on Thursday?',
  'هل مبنى البلدية مفتوح غدًا؟',
  'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?',
  'How close to my back property line can I build a deck at 40555 Utica Road?',
  'Do I need a permit to build a deck?',
  'what is the weather',
];
for (const q of qs) {
  const a = await answerQuestion(dp, q);
  console.log('\nQ:', q, '| intents:', a.parsed.intents.join(','), '| address:', a.parsed.address?.text ?? '-');
  for (const s of a.sections) {
    console.log('  [' + s.tone + ']', s.headline);
    for (const d of s.details) console.log('     ', d);
    for (const qq of s.quotes) console.log('      >', qq.text);
    if (s.warnings.length) console.log('      !', s.warnings.join(' | '));
  }
  for (const t of a.trace) console.log('   trace:', t.tool, t.ok, t.ms + 'ms', t.summary);
}
