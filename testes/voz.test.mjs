import test from 'node:test';
import assert from 'node:assert/strict';
import { arrumar, emNumero } from '../app/voz.js';

test('número falado vira número escrito', () => {
  for (const [dito, n] of [['12', '12'], ['12 reais e 50 centavos', '12,50'], ['R$ 1.500', '1.500'], ['2 e meio', '2,5'], ['dois e meio', '2,5'],
    ['meio', '0,5'], ['meia dúzia', '6'], ['50 centavos', '0,50'], ['três litros', '3'], ['não sei', '']]) assert.equal(emNumero(dito), n, dito);
});
test('texto, e-mail e telefone', () => {
  assert.equal(arrumar('ração de galinha.', 'texto'), 'Ração de galinha');
  assert.equal(arrumar('Lívia arroba gmail ponto com', 'email'), 'lívia@gmail.com');
  assert.equal(arrumar('24 99999-0000', 'telefone'), '24999990000');
});
