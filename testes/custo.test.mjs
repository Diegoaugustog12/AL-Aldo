import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contaProducao } from '../app/custoConta.js';

const agora = Date.parse('2026-12-31T12:00:00Z'), ha = (d) => new Date(agora - d * 86400000).toISOString();
const produtos = new Map([['l', { pid: 'l', cat: 'leite', origem: 'sitio' }], ['o', { pid: 'o', cat: 'ovo', origem: 'sitio' }], ['q', { pid: 'q', cat: 'queijo', origem: 'sitio' }]]);
const gasto = (valor, atividade, extra = {}) => ({ despesa: true, area: 'sitio', valor, atividade, texto: '', quando: ha(30), ...extra });

test('custo por litro, por ovo e por queijo', () => {
  const r = contaProducao({ produtos, config: { custoMaoDeObra: 40000, 'receita:q': { insumos: 200 } },
    // 30 dias: leite gasta 800, ovos 200; 1500 L e 300 ovos no mês
    dinheiro: [gasto(80000, 'leite'), gasto(20000, 'ovo'), gasto(120000, 'leite', { meses: 12 }), gasto(999999, 'leite', { area: 'loja' })],
    producoes: [{ pid: 'l', qtd: 1500000, quando: ha(30) }, { pid: 'o', qtd: 300000, quando: ha(30) }, { pid: 'q', qtd: 2000, usoQtd: 20000, quando: ha(1) }] }, agora);
  const leite = r.ativas.find((a) => a.k === 'leite');
  assert.equal(Math.round(leite.invest), 10000);
  assert.equal(Math.round(leite.total), 80000 + 10000 + Math.round(40000 * 90 / 110));
  assert.equal(Math.round(leite.porUnidade), Math.round(leite.total / 1500));
  assert.equal(Math.round(r.queijos[0].porUnidade), Math.round(10 * leite.porUnidade + 200));
});

test('sem gasto anotado não inventa custo', () => {
  assert.equal(contaProducao({ produtos, config: {}, dinheiro: [], producoes: [{ pid: 'l', qtd: 1000, quando: ha(1) }] }, agora).custos.size, 0);
});

test('receita: insumo por quantidade, por leite e viagem dividida', async () => {
  const { extras } = await import('../app/receitaConta.js');
  const itens = new Map([['c', { custoPreco: 3000, custoTam: 1000 }], ['s', { custoPreco: 500, custoTam: 1000 }]]);
  const config = { 'carro:a': { kml: 10000, combustivel: 600 },
    // 10 ml de coalho a cada 50 L (8 L por queijo) + 20 g de sal por queijo + 100 km para 50 queijos
    'receita:q': { litros: 8, insumos: 50, usa: [{ iid: 'c', qtd: 10, cada: 50000, base: 'leite' }, { iid: 's', qtd: 20, cada: 1000, base: 'un' }], viagem: { carro: 'a', km: 100000, dia: 4000 }, rende: 50000 } };
  const x = extras({ config, itens, precos: new Map() }, 'q');
  assert.equal(x.usa[0].custo, 4.8);
  assert.equal(x.usa[1].custo, 10);
  assert.equal(x.viagem, 200);
  assert.equal(x.total, 264.8);
});

test('gasto fixo por semana e por dia útil vira valor por mês', async () => {
  const { porMes } = await import('../app/receitaConta.js');
  assert.equal(porMes({ valor: 100 }), 100);
  assert.equal(Math.round(porMes({ valor: 30000, cada: 'semana' })), 130000);
  assert.equal(Math.round(porMes({ valor: 6000, cada: 'util' })), 130000);
});
