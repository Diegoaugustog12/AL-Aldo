// O dia: resumo da manhã, entregas por bairro e quem avisar quando sai um produto.
import { diaLocal, diasAte, emAberto, reais } from './nucleo.js';
import { app, esc, simples, campo, icone, vazio, folha, fechar, lancar, linkZap, prazo } from './comum.js';
import * as encomendas from './encomendas.js';
import * as prazoFiado from './prazo.js';
import * as tarefas from './tarefas.js';
import * as sitio from './sitio.js';
import { paraDar } from './vacinas.js';

const entregas = () => encomendas.abertas().filter((e) => diasAte(e.data) <= 0);
const cobrancas = () => [...app.E.clientes.values()].filter((c) => emAberto(c).some((x) => x.vence && x.vence <= diaLocal()));
const onde = (c) => [c?.rua, c?.bairro].filter(Boolean).join(', ');
const mapa = (lugar) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`;

export function resumoDoDia() {
  const linhas = [['encomendas', 'entregas', entregas().length, 'entrega'], ['fiado', 'moeda', cobrancas().length, 'cobrança'],
    ['lembretes', 'seringa', sitio.animais().filter((a) => paraDar(a).length).length, 'animal com vacina'], ['tarefas', 'tarefa', tarefas.abertas().filter((t) => t.data && diasAte(t.data) <= 0).length, 'tarefa']]
    .filter(([, , n]) => n);
  if (!linhas.length) return '';
  const nome = (n, t) => `${n} ${n === 1 ? t : t === 'animal com vacina' ? 'animais com vacina' : `${t}s`}`;
  return `<h2 class="titulo-grupo">Resumo de hoje</h2><div class="fichas resumo-dia">${linhas.map(([tela, , n, t]) => `<button class="botao claro" data-a="ir" data-tela="${tela === 'encomendas' ? 'entregas' : tela}">${nome(n, t)}</button>`).join('')}</div>`;
}

export const TELAS = {
  entregas() {
    const porBairro = new Map();
    for (const e of entregas()) { const b = app.E.clientes.get(e.cid)?.bairro || 'Sem bairro'; porBairro.set(b, [...(porBairro.get(b) || []), e]); }
    if (!porBairro.size) return { titulo: 'Entregas de hoje', corpo: vazio('encomenda', 'Nenhuma entrega para hoje.', 'Ver encomendas', 'encomendas') };
    return { titulo: 'Entregas de hoje', corpo: [...porBairro].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([bairro, l]) => `<h2 class="titulo-grupo">${esc(bairro)}</h2>${l.map((e) => {
      const c = app.E.clientes.get(e.cid), lugar = onde(c);
      return `<div class="carta"><div class="linha"><b>${esc(encomendas.nomeDe(e))}</b><span>${prazo(e.data)}</span></div><span>${esc(encomendas.oQue(e))}</span><span class="apoio">${esc(lugar || 'Sem endereço')} · falta ${reais(e.total - e.sinal)}</span>
        <button class="botao" data-a="entregar" data-id="${e.eid}">Entreguei</button>
        <div class="duas">${lugar ? `<a class="botao claro" target="_blank" rel="noopener" href="${esc(mapa(lugar))}">Ver no mapa</a>` : ''}<button class="botao claro" data-a="endereco" data-id="${e.cid}">${lugar ? 'Mudar endereço' : 'Pôr endereço'}</button></div></div>`;
    }).join('')}`).join('') };
  },
  // Quem costuma comprar um produto, para avisar quando sair.
  avisar({ id }) {
    const lista = [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const p = app.E.produtos.get(id);
    if (!p) return { titulo: 'Avisar quem compra', corpo: `<p class="apoio">O que saiu novo?</p><div class="lista">${lista.map((x) => `<button data-a="ir" data-tela="avisar" data-id="${x.pid}"><span>${esc(x.nome)}</span></button>`).join('')}</div>` };
    const vezes = new Map();
    for (const v of app.E.vendas) if (v.dados.cid && v.dados.itens.some((i) => i.pid === id)) vezes.set(v.dados.cid, (vezes.get(v.dados.cid) || 0) + 1);
    const quem = [...vezes].sort((a, b) => b[1] - a[1]).map(([cid, n]) => [app.E.clientes.get(cid), n]).filter(([c]) => c);
    const recado = (c) => `Oi, ${c.nome.split(' ')[0]}! Saiu ${p.nome} novo: ${reais(p.preco)} / ${p.un}. Quer que eu separe?`;
    return { titulo: `Avisar: ${esc(p.nome)}`, corpo: quem.length ? `<div class="lista">${quem.map(([c, n]) => `<a target="_blank" rel="noopener" href="${esc(linkZap(c.tel, recado(c)))}"><span>${esc(c.nome)}<small>comprou ${n} ${n === 1 ? 'vez' : 'vezes'}</small></span><span class="valor">Avisar</span></a>`).join('')}</div>` : '<p class="apoio">Ninguém com nome comprou esse produto ainda.</p>' };
  },
};

export const ACOES = {
  endereco(b) {
    const c = app.E.clientes.get(b.dataset.id);
    folha(`<h2>${esc(c.nome)}</h2>${campo('Bairro', 'bairro', `maxlength="40" list="bairros" value="${esc(c.bairro || '')}"`)}<datalist id="bairros">${[...new Set([...app.E.clientes.values()].map((x) => x.bairro).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
      ${campo('Rua e número', 'rua', `maxlength="80" value="${esc(c.rua || '')}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const bairro = f.elements.bairro.value.trim(), rua = f.elements.rua.value.trim();
      fechar(); await lancar('cliente', { cid: c.cid, bairro, rua }, 'Endereço salvo');
    });
  },
};
