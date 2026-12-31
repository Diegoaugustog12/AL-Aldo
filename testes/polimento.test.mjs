import { test } from 'node:test';
import assert from 'node:assert/strict';
import { telefone, erroDe } from '../app/polimento.js';

test('telefone aceita qualquer jeito', () => {
  assert.equal(telefone('24999990000'), '(24) 99999-0000');
  assert.equal(telefone('+55 24 99999.0000'), '(24) 99999-0000');
  assert.equal(telefone('2433521234'), '(24) 3352-1234');
  assert.equal(telefone('999'), '999');
});
test('erro aparece no campo', () => {
  assert.match(erroDe({ value: 'ana@gmailcom', type: 'email' }), /e-mail/);
  assert.equal(erroDe({ value: 'ana@gmail.com', type: 'email' }), '');
  assert.match(erroDe({ value: '9999', type: 'tel' }), /DDD/);
});
