// Tela "Custo de produção": quanto custa cada litro, ovo e queijo, e quanto sobra.
import { reais, quantia } from './nucleo.js';
import { contaProducao, ATIVIDADES } from './custoConta.js';
import { app, esc, emTexto } from './comum.js';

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
        ${linha(`Leite (${emTexto(Math.round(q.litros * 100), 100, 1)} L)`, c(q.leite))}${linha('Insumos e viagem', c(q.insumos))}${sobra(p, q.porUnidade)}
        <button class="botao claro" data-a="ir" data-tela="receita" data-id="${q.pid}">Ajustar receita</button></div>`;
    };
    return { titulo: 'Custo de produção', corpo: `
      <button class="botao" data-a="ir" data-tela="despesa" data-id="sitio">Anotar um gasto do sítio</button>
      <button class="botao claro" data-a="ir" data-tela="insumos" data-id="sitio">Gastos fixos por mês: ${r.mao ? c(r.mao) : 'informar'}</button>
      <button class="botao claro" data-a="ir" data-tela="insumos" data-id="loja">Insumos da loja</button>
      ${r.dias < 30 ? '<p class="apoio">Ainda há poucos dias anotados: é uma estimativa.</p>' : ''}
      ${r.ativas.map(cartao).join('') || '<p class="apoio">Anote os gastos do sítio e as colheitas para a conta aparecer.</p>'}
      ${r.queijos.length ? `<h2 class="titulo-grupo">Feitos na loja</h2>${r.queijos.map(queijo).join('')}` : ''}
      <p class="apoio">Conta: gastos dos últimos 3 meses, por mês, mais mão de obra, dividido pelo que se produz.</p>` };
  },
};
