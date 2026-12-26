import test from 'node:test';
import assert from 'node:assert/strict';
import { entender } from '../app/fala.js';

const hoje = '2026-12-26'; // sábado
test('fala vira tarefa com dia, prioridade e lista', () => {
  assert.deepEqual(entender('arrumar a cerca amanhã urgente preciso de prego, martelo e arame', hoje),
    { texto: 'Arrumar a cerca', data: '2026-12-27', prioridade: 'alta', itens: ['Prego', 'Martelo', 'Arame'] });
  assert.deepEqual(entender('roçar o pasto de baixo na segunda-feira vou precisar de gasolina e óleo', hoje),
    { texto: 'Roçar o pasto de baixo', data: '2026-12-28', prioridade: 'media', itens: ['Gasolina', 'Óleo'] });
  assert.deepEqual(entender('limpar o chiqueiro dia 5 quando der', hoje), { texto: 'Limpar o chiqueiro', data: '2027-01-05', prioridade: 'baixa', itens: [] });
  assert.equal(entender('preciso arrumar a porteira', hoje).texto, 'Preciso arrumar a porteira');
  assert.equal(entender('ordenhar amanhã, não é urgente', hoje).prioridade, 'baixa');
  assert.equal(entender('preciso de comprar ração amanhã', hoje).texto, 'Preciso de comprar ração');
  assert.equal(entender('limpar as ferramentas amanhã', hoje).texto, 'Limpar as ferramentas');
  assert.equal(entender('roçar dia 31 de janeiro', hoje).data, '2027-01-31');
  assert.equal(entender('vacinar daqui a 3 dias', hoje).data, '2026-12-29');
});
