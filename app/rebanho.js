// Vacas (e cabras, búfalas) de leite: quem tira de manhã, quem tira à tarde, secando e seca.
import { app, esc, dataBr, icone, lancar, filtros, achavel, nada } from './comum.js';
import { simples } from './comum.js';

export const daLeite = (a) => Boolean(a) && !a.lote && !a.saiu && a.ativo !== false && a.sexo !== 'm'
  && (a.especie === 'bovino' || /vaca|cabra|bufal|ovelha/.test(simples(app.E.categorias.get(`bicho:${a.especie}`)?.nome || a.especie || '')));
export const FASES = { leite: 'No leite', secando: 'Secando', seca: 'Seca', '': 'Não marcada' };
const manha = (a) => a.fase === 'leite' && a.manha !== false;
const tarde = (a) => a.fase === 'leite' && a.tarde !== false;
export const vacas = () => [...app.E.animais.values()].filter(daLeite).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

const botao = (acao, a, texto, extra = '') => `<button data-a="${acao}" data-id="${a.aid}" ${extra}>${texto}</button>`;
const fase = (a, f, texto) => botao('fase', a, texto, `data-fase="${f}"`);
export function controles(a) {
  if (a.fase === 'leite') return `${botao('turno', a, 'Manhã', `data-t="manha" aria-pressed="${manha(a)}"`)}${botao('turno', a, 'Tarde', `data-t="tarde" aria-pressed="${tarde(a)}"`)}${fase(a, 'secando', 'Secar')}`;
  if (a.fase === 'secando') return fase(a, 'seca', 'Já secou') + fase(a, 'leite', 'Voltar ao leite');
  return fase(a, 'leite', 'Pôr no leite') + (a.fase === 'seca' ? '' : fase(a, 'seca', 'Está seca'));
}
const secarEm = (a) => a.prenhe?.secar && a.fase !== 'seca' ? `Secar até ${dataBr(a.prenhe.secar)}` : '';
const linha = (a) => {
  const marcas = [a.fase || 'sem', manha(a) && 'manha', tarde(a) && 'tarde'].filter(Boolean).join(' ');
  return `<div class="vaca ${a.fase || ''}" ${achavel('ordenha', a.nome, marcas)}><button class="nome" data-a="ir" data-tela="animal" data-id="${a.aid}">${esc(a.nome)}${secarEm(a) ? `<small>${secarEm(a)}</small>` : ''}</button><div class="chaves">${controles(a)}</div></div>`;
};

export const TELAS = {
  ordenha() {
    const l = vacas(), n = (serve) => l.filter(serve).length;
    if (!l.length) return { titulo: 'Vacas de leite', corpo: `<div class="vazio">${icone('leite')}<p>Cadastre as vacas primeiro.</p><button class="botao" data-a="ir" data-tela="novoAnimal">Cadastrar vaca</button></div>` };
    return { titulo: 'Vacas de leite', corpo: `
      ${filtros('ordenha', { '': `Todas ${l.length}`, manha: `Manhã ${n(manha)}`, tarde: `Tarde ${n(tarde)}`, secando: `Secando ${n((a) => a.fase === 'secando')}`, seca: `Secas ${n((a) => a.fase === 'seca')}` })}
      ${[['No leite', 'leite'], ['Secando', 'secando'], ['Secas', 'seca'], ['Não marcadas', '']].map(([titulo, f]) => { const g = l.filter((a) => (a.fase || '') === f); return g.length ? `<section data-grupo><h2 class="titulo-grupo">${titulo}</h2><div class="lista">${g.map(linha).join('')}</div></section>` : ''; }).join('')}${nada('ordenha')}
      <button class="botao claro" data-a="ir" data-tela="novoAnimal">Cadastrar vaca</button>` };
  },
};

const nomeDe = (id) => app.E.animais.get(id).nome;
export const ACOES = {
  async turno(b) {
    const a = app.E.animais.get(b.dataset.id), t = b.dataset.t, ligado = (t === 'manha' ? manha : tarde)(a);
    await lancar('animal', { aid: a.aid, [t]: !ligado }, `${a.nome}: ${ligado ? 'saiu da' : 'entrou na'} ordenha da ${t === 'manha' ? 'manhã' : 'tarde'}`);
  },
  async fase(b) {
    const { id, fase: f } = b.dataset;
    await lancar('animal', { aid: id, fase: f, ...(f === 'leite' ? { manha: true, tarde: true } : {}) }, `${nomeDe(id)}: ${FASES[f].toLowerCase()}`);
  },
};
