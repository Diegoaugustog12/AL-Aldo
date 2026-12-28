import test from 'node:test';
import assert from 'node:assert/strict';
import { arrumar, emNumero, emRelogio, formatar } from '../app/voz.js';

test('número falado vira número escrito', () => {
  for (const [dito, n] of [['12', '12'], ['12 reais e 50 centavos', '12,50'], ['R$ 1.500', '1.500'], ['2 e meio', '2,5'], ['dois e meio', '2,5'],
    ['meio', '0,5'], ['meia dúzia', '6'], ['50 centavos', '0,50'], ['três litros', '3'], ['não sei', '']]) assert.equal(emNumero(dito), n, dito);
});
test('texto, e-mail e telefone', () => {
  assert.equal(arrumar('ração de galinha.', 'texto'), 'Ração de galinha');
  assert.equal(arrumar('Lívia arroba gmail ponto com', 'email'), 'lívia@gmail.com');
  assert.equal(arrumar('24 99999-0000', 'telefone'), '24999990000');
});
test('dinheiro e hora saem no formato certo', () => {
  assert.equal(arrumar('12 reais e 50 centavos', 'dinheiro'), 'R$ 12,50');
  assert.equal(arrumar('1500', 'dinheiro'), 'R$ 1.500,00');
  for (const [dito, sai] of [['pagar 20 reais', 'pagar R$ 20,00'], ['R$ 8 o queijo', 'R$ 8,00 o queijo'], ['12 horas e 30 minutos', '12h30'], ['entregar às 12:30', 'entregar às 12h30'],
    ['às 3 da tarde', 'às 15h'], ['às duas e meia', 'às duas e meia'], ['às 2 e meia', 'às 2h30'], ['2 queijos e 3 ovos', '2 queijos e 3 ovos'], ['3 litros', '3 litros']]) assert.equal(formatar(dito), sai, dito);
  for (const [dito, sai] of [['12 horas e 30', '12:30'], ['8', '08:00'], ['meio-dia e meia', '12:30'], ['7 e meia da noite', '19:30'], ['nada', '']]) assert.equal(emRelogio(dito), sai, dito);
});
