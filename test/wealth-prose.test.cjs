'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {reports} = require('../lib/seohwa-report');
const {unscopedAbsence, confirmedPillars} = require('../lib/wealth-prose');
const {recoveryChapters, recover} = require('../lib/wealth-chapter-recovery');
const service = reports.get('dogyeom');

const three = {year:'甲申', month:'甲戌', day:'甲辰'};
const one = {day:'甲辰'};

test('absence in an incomplete chart must be limited to an observed scope', () => {
  assert.equal(unscopedAbsence('식신과 편재가 들어와도 혼자 끝낼 수 없는 일은 부담이 돼요.',three),false);
  assert.equal(unscopedAbsence('재성이 없어서 혼자 끝낼 수 없는 일은 부담이 돼요.',three),true);
  assert.deepEqual(confirmedPillars(three), ['연주','월주','일주']);
  assert.deepEqual(confirmedPillars(one), ['일주']);
  for (const claim of ['원국에서는 재성이 보이지 않아요.', '천간에는 재성이 없습니다.',
    '천간에 드러나지 않는 정재는 지장간에 숨어 있어요.', '정재가 지장간에만 있어요.']) {
    assert.equal(unscopedAbsence(claim, three), true, claim);
  }
  for (const claim of ['태어난 연·월·일에서 확인한 정재는 겉에 없어요.', '확인한 세 기둥에서는 재성이 보이지 않아요.',
    '월지에는 편재가 없어요.', '올해 세운에는 정재가 보이지 않아요.', '원국 전체에 재성이 없는지는 알 수 없어요.']) {
    assert.equal(unscopedAbsence(claim, three), false, claim);
  }
  assert.equal(unscopedAbsence('확인한 세 기둥에서는 재성이 보이지 않아요.', one), true);
  assert.equal(unscopedAbsence('월지에 재성이 보이지 않아요.', one), true);
  assert.equal(unscopedAbsence('일지에는 정재가 드러나지 않아요.', one), false);
});

test('the paid report validator repairs an unsupported risk month or a definitive unknown-hour absence locally', () => {
  const profile = {y:1985,m:2,d:4,hourValue:'unknown',gender:'female',calType:'solar'};
  const {calendar,context} = service.calculate({profile,choice:1});
  const evidence = [...context.readings,...context.supportingReadings];
  const plan = Array.from({length:5},(_,i)=>({title:'장 '+(i+2),requiredBasis:evidence[i%evidence.length].id}));
  const build = () => recoveryChapters(calendar,plan,evidence);
  const validate = input => service.checked(input,evidence,plan,calendar);
  const list = calendar.ranking.expense.map(m=>m+'월 '+calendar.rows.find(r=>r.month===m).expenseScore).join(', ');
  const scored=build();
  scored[3].paragraphs[0]+=' 지출 지표는 '+list+'예요.';
  assert.equal(validate({chapters:scored}).length,5);
  scored[3].paragraphs[0]+=' 78월은 없어요.';
  assert.throws(()=>validate({chapters:scored}),/SEOHWA_PARAGRAPH_FORMAT/);
  const other = calendar.rows.find(row=>!calendar.ranking.expense.includes(row.month)).month;
  for (const [index,unsourced] of [[0,'이 원국에는 정재가 없어요.'],[3,other+'월에 지출이 늘어요.']]) {
    const chapters = build();
    chapters[index].paragraphs[0] += ' '+unsourced;
    let rejected;
    try { validate({chapters}); } catch (error) { rejected=error; }
    assert.equal(rejected?.chapterIndex,index);
    const result = recover({chapters},rejected,build,validate);
    assert.deepEqual(result.recoveredChapters,[index+2]);
    assert.equal(result.body.length,5);
    assert.ok(!result.body[index].paragraphs.some(text=>text.includes(unsourced)));
  }
});
