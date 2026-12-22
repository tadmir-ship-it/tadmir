import assert from 'node:assert/strict';
import test from 'node:test';
import en from './en.js';
import ja from './ja.js';
import t, { categoryName, getLanguage, setLanguage } from './index.js';

function shape(node, path = '') {
  if (Array.isArray(node)) return [`${path}[${node.length}]`];
  if (node && typeof node === 'object') return Object.keys(node).sort().flatMap((k) => shape(node[k], `${path}.${k}`));
  return [`${path}:${typeof node}`];
}

test('Japanese has exactly the English keys', () => {
  assert.deepEqual(shape(ja), shape(en));
});

test('text follows the chosen language, even through a saved section', () => {
  const claims = t.claims; // the way pages keep a section at module level
  setLanguage('ja');
  assert.equal(getLanguage(), 'ja');
  assert.equal(claims.title, 'クレーム一覧');
  assert.equal(t.status.in_progress, '対応中');
  assert.equal(categoryName({ category: 'Billing', category_ja: '請求' }), '請求');
  assert.equal(categoryName({ name_en: 'Billing', name_ja: '請求' }), '請求');
  assert.deepEqual(Object.keys(t.priority), ['high', 'medium', 'low']);
  setLanguage('en');
  assert.equal(claims.title, 'Claims');
  assert.equal(categoryName({ name: 'Billing', name_ja: '請求' }), 'Billing');
});

test('stored log sentences shown in Japanese', () => {
  const s = ja.modifiedLog.summary;
  assert.equal(s('CLM-2026-0006 submitted by Dash Test · status New, priority Medium'), 'CLM-2026-0006：Dash Test 様から受付 · ステータス 新規、優先度 中');
  assert.equal(s('Added staff account Rina Test (ID rina.test, Support staff)'), 'スタッフアカウント「Rina Test」を追加（ID rina.test、サポート担当）');
  assert.equal(s('Edited staff account Rina T: name "Rina Test" → "Rina T", email changed, deactivated, password reset'),
    'スタッフアカウント「Rina T」を編集：氏名「Rina Test」→「Rina T」、メールアドレスを変更、無効に変更、パスワードを再設定');
  assert.equal(s('Added category "Packaging damage" / "梱包の破損"'), 'カテゴリ「梱包の破損」（Packaging damage）を追加');
  assert.equal(s('Category "Packing": renamed "Packaging" → "Packing", removed from the web form'), 'カテゴリ「Packing」：英語名「Packaging」→「Packing」、Webフォームから非表示');
  assert.equal(s('Something new'), 'Something new'); // unknown sentences stay as stored
  assert.equal(ja.label('In progress'), '対応中');
  assert.equal(ja.label('Ken Watanabe'), 'Ken Watanabe');
});
