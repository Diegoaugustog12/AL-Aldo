// Tela "Custo de produção": quanto custa cada litro, ovo e queijo, e quanto sobra.
import { reais, quantia } from './nucleo.js';
import { contaProducao, ATIVIDADES } from './custoConta.js';
import { app, esc, campo, num, emTexto, folha, fechar, lancar, precisaNumero } from './comum.js';

const linha = (a, b, classe = '') => `<div class="linha"><span>${a}</span><b class="${classe}">${b}</b></div>`;
const c = (v) => reais(Math.round(v));
const UNIDADE = { leite: ['litro', 'L'], ovo: ['ovo', 'un'] };
// De cada unidade vendida: quanto é custo e quanto é lucro.
function sobra(p, custo, fator = 1) {
  if (!p?.preco) return '';
  const preco = p.preco / fator, ganho = preco - custo;
  return `${linha('Vende por', c(preco))}${linha(ganho < 0 ? 'Perde em cada' : 'Lucro em cada', c(Math.abs(ganho)), ganho < 0 ? 'negativo' : 'barato')}`;
}
const venda = (cat) => [...app.E.produtos.values()].find((p) => p.ativo !== false && p.cat === cat && p.origem === 'sitio' && p.preco > 0);

export const TELAS = {
  custo() {
    const r = contaProducao(app.E);
    const cartao = (a) => {
      const p = venda(a.k), dz = a.k === 'ovo' && p?.un === 'dz', fator = dz ? 12 : 1;
      const un = UNIDADE[a.k];
      return `<div class="carta"><h2>${ATIVIDADES[a.k]}</h2>
        ${a.porUnidade != null && un ? `<span class="grande">${c(a.porUnidade / (a.k === 'ovo' && venda('ovo')?.un === 'dz' ? 12 : 1))}</span><span class="apoio">custo por ${un[0]}</span>${sobra(p, a.porUnidade / fator, fator)}` : ''}
        <h3>Gasto por mês</h3>${linha('Gastos dela', c(a.gastos))}${a.invest ? linha('Construção, animal, máquina', c(a.invest)) : ''}${a.parteGeral ? linha('Parte do sítio todo', c(a.parteGeral)) : ''}${linha('Total', c(a.total))}
        ${a.producao && un ? linha('Produz por mês', quantia(Math.round(a.producao * 1000), dz ? 'dz' : un[1])) : ''}
        ${a.porUnidade == null && un ? '<p class="apoio">Falta anotar gasto ou colheita.</p>' : ''}</div>`;
    };
    const queijo = (q) => {
      const p = app.E.produtos.get(q.pid);
      return `<div class="carta"><h2>${esc(p.nome)}</h2><span class="grande">${c(q.porUnidade)}</span><span class="apoio">custo por ${p.un}</span>
        ${linha(`Leite (${emTexto(Math.round(q.litros * 100), 100, 1)} L)`, c(q.leite))}${linha('Coalho, sal, embalagem', c(q.insumos))}${sobra(p, q.porUnidade)}
        <button class="botao claro" data-a="receita" data-id="${q.pid}">Ajustar receita</button></div>`;
    };
    return { titulo: 'Custo de produção', corpo: `
      <button class="botao" data-a="ir" data-tela="despesa" data-id="sitio">Anotar um gasto do sítio</button>
      <button class="botao claro" data-a="maoDeObra">Mão de obra por mês: ${r.mao ? c(r.mao) : 'informar'}</button>
      ${r.dias < 30 ? '<p class="apoio">Ainda há poucos dias anotados: é uma estimativa.</p>' : ''}
      ${r.ativas.map(cartao).join('') || '<p class="apoio">Anote os gastos do sítio e as colheitas para a conta aparecer.</p>'}
      ${r.queijos.length ? `<h2 class="titulo-grupo">Feitos na loja</h2>${r.queijos.map(queijo).join('')}` : ''}
      <p class="apoio">Conta: gastos dos últimos 3 meses, por mês, mais mão de obra, dividido pelo que se produz.</p>` };
  },
};

export const ACOES = {
  maoDeObra() {
    const v = app.E.config.custoMaoDeObra;
    folha(`<h2>Mão de obra do sítio</h2>${campo('Quanto por mês (R$)', 'valor', `${num} required value="${v ? emTexto(v, 100, 2) : ''}"`, 'Salários, diárias e o seu trabalho. Não lance de novo em "Gastei".')}<button class="botao">Salvar</button>`, async (f) => {
      const valor = precisaNumero(f, 'valor', 'dinheiro', 0); if (valor == null) return;
      fechar(); await lancar('config', { custoMaoDeObra: valor }, 'Mão de obra salva');
    });
  },
  receita(b) {
    const id = b.dataset.id, r = app.E.config[`receita:${id}`] || {};
    folha(`<h2>${esc(app.E.produtos.get(id).nome)}</h2>${campo('Litros de leite em cada um', 'litros', `inputmode="decimal" value="${r.litros ? emTexto(Math.round(r.litros * 1000), 1000, 0) : ''}"`)}
      ${campo('Coalho, sal, embalagem em cada um (R$)', 'insumos', `${num} value="${r.insumos ? emTexto(r.insumos, 100, 2) : ''}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const novo = {};
      if (f.elements.litros.value.trim()) { const l = precisaNumero(f, 'litros', 'peso'); if (l == null) return; novo.litros = l / 1000; }
      if (f.elements.insumos.value.trim()) { const v = precisaNumero(f, 'insumos', 'dinheiro', 0); if (v == null) return; novo.insumos = v; }
      fechar(); await lancar('config', { [`receita:${id}`]: novo }, 'Receita salva');
    });
  },
};
