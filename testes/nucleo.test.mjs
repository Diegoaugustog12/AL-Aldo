import { precoInsumo } from '../app/receitaConta.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, resumo, lerNumero, valorItem, cotar, sobra, contaCaminho, emAberto, ciclo, pontualidade } from '../app/nucleo.js';

let n = 0;
const l = (tipo, dados, autor = 'Aldo', min = ++n) => ({ id: `id${String(++n).padStart(4, '0')}`, tipo, dados, autor, criado_em: new Date(1.8e12 + min * 60000).toISOString() });
const tudo = [0, 4e12];
const queijo = () => l('produto', { pid: 'q', nome: 'Queijo', un: 'un', preco: 3500, custo: 1800, origem: 'sitio' });
const venda = (qtd, forma = 'dinheiro', extra = {}, autor, min) => l('venda', { itens: [{ pid: 'q', qtd: qtd * 1000, preco: 3500 }], total: qtd * 3500, forma, ...extra }, autor, min);

test('venda baixa estoque e soma lucro', () => {
  const e = calcular([queijo(), l('entrada', { pid: 'q', qtd: 10000, origem: 'sitio' }), venda(3)]);
  assert.equal(e.produtos.get('q').estoque, 7000);
  const r = resumo(e, ...tudo);
  assert.deepEqual([r.vendeu, r.custo, r.lucro, r.entrou], [10500, 5400, 5100, 10500]);
});
test('fiado não é dinheiro que entrou, e pagamento parcial baixa a dívida', () => {
  const ls = [queijo(), l('cliente', { cid: 'j', nome: 'João', deveAntes: 1000 }), venda(2, 'fiado', { cid: 'j' })];
  assert.equal(calcular(ls).clientes.get('j').deve, 8000);
  assert.equal(resumo(calcular(ls), ...tudo).entrou, 0);
  assert.equal(resumo(calcular(ls), ...tudo).vendeu, 7000);
  ls.push(l('recebimento', { cid: 'j', valor: 5000, forma: 'pix' }));
  const e = calcular(ls);
  assert.equal(e.clientes.get('j').deve, 3000);
  assert.equal(resumo(e, ...tudo).entrou, 5000);
  assert.equal(resumo(e, ...tudo).vendeu, 7000);
});
test('mudar o nome do cliente não mexe na dívida', () => {
  const e = calcular([l('cliente', { cid: 'j', nome: 'Jo', deveAntes: 1000 }), l('cliente', { cid: 'j', nome: 'João' })]);
  assert.deepEqual([e.clientes.get('j').deve, e.clientes.get('j').nome], [1000, 'João']);
});
test('cancelar desfaz tudo, mesmo chegando fora de ordem', () => {
  const v = venda(2), a = l('anula', { alvo: v.id });
  const e = calcular([a, v, queijo()]);
  assert.equal(e.vendas.length, 0);
});
test('o resultado não depende da ordem de chegada', () => {
  const ls = [queijo(), l('entrada', { pid: 'q', qtd: 5000, origem: 'compra', valor: 10000, forma: 'pix' }), venda(1), l('ajuste', { pid: 'q', delta: -1000, motivo: 'perda' })];
  const foto = (x) => JSON.stringify([[...calcular(x).produtos], resumo(calcular(x), ...tudo)]);
  assert.equal(foto(ls), foto([...ls].reverse()));
});
test('custo médio mistura compras', () => {
  const e = calcular([queijo(), l('entrada', { pid: 'q', qtd: 10000, origem: 'compra', valor: 10000, forma: 'pix' }), l('entrada', { pid: 'q', qtd: 10000, origem: 'compra', valor: 20000, forma: 'pix' })]);
  assert.equal(e.produtos.get('q').custo, 1500);
});
test('sem custo avisa em vez de inventar lucro', () => {
  const p = queijo(); delete p.dados.custo;
  assert.ok(resumo(calcular([p, venda(1)]), ...tudo).semCusto.has('q'));
});
test('conta a pagar só sai do dinheiro uma vez, mesmo paga pelos dois', () => {
  const c = l('entrada', { pid: 'q', qtd: 1000, origem: 'compra', valor: 9000, forma: 'depois' });
  assert.equal(calcular([queijo(), c]).aPagar.size, 1);
  const e = calcular([queijo(), c, l('pagamento', { alvo: c.id, forma: 'pix' }), l('pagamento', { alvo: c.id, forma: 'pix' }, 'Lívia')]);
  assert.equal(e.aPagar.size, 0);
  assert.equal(resumo(e, ...tudo).saiu, 9000);
});
test('venda parecida: só entre pessoas diferentes, perto no tempo e não respondida', () => {
  const q = queijo(), a = venda(2, 'dinheiro', {}, 'Aldo', 9000), b = venda(2, 'pix', {}, 'Lívia', 9005);
  assert.equal(calcular([q, a, b]).parecidos.length, 1);
  assert.equal(calcular([q, a, { ...b, autor: 'Aldo' }]).parecidos.length, 0);
  assert.equal(calcular([q, a, venda(2, 'pix', {}, 'Lívia', 9020)]).parecidos.length, 0);
  assert.equal(calcular([q, a, b, l('distintas', { a: b.id, b: a.id })]).parecidos.length, 0);
  const e = calcular([q, a, b, l('anula', { alvo: b.id }), l('anula', { alvo: b.id })]);
  assert.deepEqual([e.parecidos.length, e.vendas.length], [0, 1]);
});
test('números digitados', () => {
  assert.deepEqual(['12,50', '12.50', '1.234,56', '1.500', 'R$ 7', '', 'abc', '-3'].map((x) => lerNumero(x)), [1250, 1250, 123456, 150000, 700, null, null, null]);
  assert.deepEqual(['0,5', '1.500', '2'].map((x) => lerNumero(x, 'peso')), [500, 1500, 2000]);
  assert.equal(valorItem(7890, 333), 2627);
});

test('cancelar a compra cancela o pagamento dela', () => {
  const c = l('entrada', { pid: 'q', qtd: 1000, origem: 'compra', valor: 9000, forma: 'depois' }), p = l('pagamento', { alvo: c.id, forma: 'pix' });
  const e = calcular([queijo(), c, p, l('anula', { alvo: c.id })]);
  assert.ok(e.anulados.has(p.id));
  assert.equal(resumo(e, ...tudo).saiu, 0);
});
test('animais: grupo nasce, vende e o dinheiro conta; cancelar vacina tira o lembrete', () => {
  const t = l('tratamento', { tid: 't', remedio: 'X', aids: ['g'], data: '2026-01-01' });
  const ls = [l('animal', { aid: 'g', nome: 'Galinhas', lote: true, qtd: 10 }), l('animal_mov', { aid: 'g', delta: 5, motivo: 'nasceu' }),
    l('animal_mov', { aid: 'g', delta: -3, motivo: 'vendeu', valor: 9000, forma: 'pix' }), t, l('lembrete', { rid: 'r', de: 't', texto: 'Repetir', data: '2026-01-16' })];
  assert.equal(calcular(ls).animais.get('g').qtd, 12);
  assert.equal(resumo(calcular(ls), ...tudo).entrou, 9000);
  assert.equal(resumo(calcular(ls), ...tudo).lucro, 0);
  assert.equal(calcular(ls).lembretes.size, 1);
  assert.equal(calcular([...ls, l('anula', { alvo: t.id })]).lembretes.size, 0);
});
test('mais barato considera embalagem fechada', () => {
  const e = calcular([l('loja', { fid: 'a', nome: 'A' }), l('loja', { fid: 'b', nome: 'B' }), l('preco', { iid: 'r', fid: 'a', tam: 25000, preco: 6800 }), l('preco', { iid: 'r', fid: 'b', tam: 20000, preco: 5900 })]);
  assert.deepEqual(cotar(e, 'r', 20000).map((c) => [c.fid, c.total]), [['b', 5900], ['a', 6800]]);
  assert.deepEqual(cotar(e, 'r', 50000).map((c) => [c.fid, c.total]), [['a', 13600], ['b', 17700]]);
});

test('produção entra no estoque; queijo gasta leite; cancelar devolve', () => {
  const base = [l('produto', { pid: 'leite', nome: 'Leite', un: 'L', preco: 600 }), queijo(), l('producao', { pid: 'leite', qtd: 30000 })];
  const fez = l('producao', { pid: 'q', qtd: 2000, usoPid: 'leite', usoQtd: 20000 });
  const antes = calcular(base).produtos.get('q').estoque;
  const e = calcular([...base, fez]);
  assert.equal(e.produtos.get('leite').estoque, 10000);
  assert.equal(e.produtos.get('q').estoque, antes + 2000);
  assert.equal(calcular([...base, fez, l('anula', { alvo: fez.id })]).produtos.get('leite').estoque, 30000);
});
test('lançamento atrasado conta no dia informado', () => {
  const e = calcular([l('despesa', { descricao: 'luz', valor: 5000, area: 'loja', forma: 'pix', dia: '2020-03-10' })]);
  assert.equal(resumo(e, Date.parse('2020-03-10T00:00:00'), Date.parse('2020-03-11T00:00:00')).despesasLoja, 5000);
});
test('conta a prazo só vira despesa quando paga', () => {
  const c = l('conta', { descricao: 'luz', valor: 7000, vence: '2030-01-01', area: 'loja' });
  assert.equal(resumo(calcular([c]), ...tudo).saiu, 0);
  const r = resumo(calcular([c, l('pagamento', { alvo: c.id, forma: 'pix' })]), ...tudo);
  assert.equal(r.saiu, 7000); assert.equal(r.despesasLoja, 7000);
});
test('ração em casa diminui por dia', () => {
  assert.deepEqual(sobra({ tem: 20000, porDia: 4000, contado: '2030-01-01' }, '2030-01-03'), { qtd: 12000, dias: 3 });
  assert.equal(sobra({ nome: 'x' }), null);
});

test('os dois contam igual sem internet: não desconta duas vezes', () => {
  const c = () => l('ajuste', { pid: 'q', delta: -2000, total: 8000, motivo: 'contagem' });
  assert.equal(calcular([queijo(), c(), c()]).produtos.get('q').estoque, 8000);
});
test('venda de antes da contagem não desconta de novo', () => {
  const q = queijo();
  const contou = l('ajuste', { pid: 'q', delta: 10000, total: 10000, motivo: 'contagem' });
  const v = l('venda', { itens: [{ pid: 'q', qtd: 2000, preco: 100 }], total: 200, forma: 'pix', dia: '2000-01-01' });
  assert.equal(calcular([q, contou, v]).produtos.get('q').estoque, 10000);
});
test('cancelar a compra devolve a ração; cancelar dívida antiga mantém o cliente', () => {
  const item = l('item', { iid: 'r', nome: 'Ração', un: 'kg', tem: 5000, porDia: 0, contado: '2030-01-01' });
  const d = l('despesa', { descricao: 'x', valor: 1, area: 'sitio', forma: 'pix', chegou: [{ iid: 'r', qtd: 25000 }] });
  assert.equal(calcular([item, d]).itens.get('r').tem, 30000);
  assert.equal(calcular([item, d, l('anula', { alvo: d.id })]).itens.get('r').tem, 5000);
  const c = l('cliente', { cid: 'c', nome: 'Zé', deveAntes: 500 });
  assert.equal(calcular([c, l('anula', { alvo: c.id })]).clientes.get('c').deve, 0);
});

test('relógio atrasado: venda "antes" do cadastro ainda conta', () => {
  const v = l('venda', { itens: [{ pid: 'z', qtd: 5000, preco: 100 }], total: 500, forma: 'fiado', cid: 'k' });
  const p = l('produto', { pid: 'z', nome: 'Z', un: 'un', preco: 100 }), c = l('cliente', { cid: 'k', nome: 'K' });
  const e = calcular([v, p, c]);
  assert.equal(e.produtos.get('z').estoque, -5000);
  assert.equal(e.clientes.get('k').deve, 500);
});
test('o mesmo boi vendido nos dois celulares entra uma vez só, e o parto some', () => {
  const venda = () => l('animal_mov', { aid: 'b', delta: -1, motivo: 'vendeu', valor: 300000, forma: 'pix' });
  const ls = [l('animal', { aid: 'b', nome: 'B', lote: false }), l('animal', { aid: 'b', prenhe: { rid: 'p', previsto: '2030-01-01' } }),
    l('lembrete', { rid: 'p', texto: 'Parto', aids: ['b'], data: '2030-01-01', parto: true }), venda(), venda()];
  const e = calcular(ls);
  assert.equal(resumo(e, ...tudo).entrou, 300000);
  assert.ok(e.lembretes.get('p').feito);
});

test('vale a pena: custo, sobra, por hora e tempo para se pagar', () => {
  const r = contaCaminho({ preco: 3500, qtd: 20000, porUn: 5000, custoLitro: 200, insumos: 100, outros: 4000, horas: 10000, invest: 100000 });
  assert.deepEqual([r.custo, r.sobra, r.ganho, r.porHora, r.meses], [1300, 2200, 44000, 4400, 3]);
  assert.equal(contaCaminho({ preco: 3500, qtd: 0 }), null);
});
test('venda no Pix com nome do cliente não vira dívida', () => {
  const e = calcular([queijo(), l('cliente', { cid: 'j', nome: 'João' }), venda(2, 'pix', { cid: 'j' })]);
  assert.equal(e.clientes.get('j').deve, 0);
  assert.equal(resumo(e, ...tudo).entrou, 7000);
});

test('porco vendido pela loja sai do sítio, fica fora do lucro da loja e volta se cancelar', () => {
  const porco = l('animal', { aid: 'p', nome: 'Porcos', especie: 'porco', lote: true, qtd: 5 });
  const v = l('venda', { itens: [{ pid: 'p', qtd: 2000, preco: 40000, animal: true }], total: 80000, forma: 'pix' });
  const e = calcular([porco, v]);
  assert.equal(e.animais.get('p').qtd, 3);
  const r = resumo(e, ...tudo);
  assert.deepEqual([r.vendeu, r.vendeuAnimais, r.lucro, r.entrou, r.ranking.length], [80000, 80000, 0, 80000, 0]);
  assert.equal(calcular([porco, v, l('anula', { alvo: v.id })]).animais.get('p').qtd, 5);
});

test('fiado com prazos: o pagamento quita primeiro o que vence antes', () => {
  const e = calcular([queijo(), l('cliente', { cid: 'j', nome: 'João' }),
    venda(1, 'fiado', { cid: 'j', vence: '2027-02-10' }), venda(1, 'fiado', { cid: 'j', vence: '2027-01-05' }),
    l('recebimento', { cid: 'j', valor: 4000, forma: 'pix' })]);
  assert.deepEqual(emAberto(e.clientes.get('j')).map((x) => [x.vence, x.resta]), [['2027-02-10', 3000]]);
});
test('fechamento pelo dia escolhido ou no fim do mês', () => {
  assert.deepEqual(ciclo(0, '2026-12-26'), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(ciclo(0, '2027-02-28'), ['2027-02-01', '2027-02-28']);
  assert.deepEqual(ciclo(5, '2026-12-26'), ['2026-12-06', '2027-01-05']);
  assert.deepEqual(ciclo(5, '2027-01-05'), ['2026-12-06', '2027-01-05']);
});

test('pontualidade conta o que foi pago até o vencimento', () => {
  const e = calcular([queijo(), l('cliente', { cid: 'j', nome: 'João' }),
    venda(1, 'fiado', { cid: 'j', vence: '2027-01-20' }), venda(1, 'fiado', { cid: 'j', vence: '2027-01-10' }),
    l('recebimento', { cid: 'j', valor: 3500, forma: 'pix' })]); // lançado em 15/01/2027
  assert.deepEqual(pontualidade(e.clientes.get('j'), '2027-02-01'), { emDia: 0, atrasou: 2 });
});

test('insumo: compra anotada depois do "Paguei" passa a valer', () => {
  const l = (n, tipo, dados) => ({ id: `p${n}`, tipo, dados, criado_em: `2026-01-0${n}T10:00:00.000Z` });
  const item = { iid: 'i', nome: 'Coalho', un: 'L', custoPreco: 3000, custoTam: 1000 };
  const antes = [l(1, 'preco', { iid: 'i', fid: 'f', tam: 1000, preco: 2000 }), l(2, 'item', item)];
  assert.equal(precoInsumo(calcular(antes), 'i'), 3);
  const depois = [...antes, l(3, 'preco', { iid: 'i', fid: 'f', tam: 1000, preco: 5000 }), l(4, 'item', { ...item, nome: 'Coalho líquido' })];
  assert.equal(precoInsumo(calcular(depois), 'i'), 5);
});
