// Grupos só organizam: cada animal continua com a sua ficha e pode estar em vários.
import { app, esc, campo, busca, achavel, nada, folha, fechar, confirmar, torrada, lancar, lancarVarios, simples } from './comum.js';
import { lista, criarNaLista } from './cadastro.js';
import { daLeite, vacas } from './rebanho.js';

// Os do leite vêm das marcas de ordenha: marcar aqui já marca a vaca na hora de tirar leite.
const LEITE = { 'Leite de manhã e tarde': [true, true], 'Leite só de manhã': [true, false], 'Leite só à tarde': [false, true] };
const noLeite = (a, [m, t]) => a.fase === 'leite' && (a.manha !== false) === m && (a.tarde !== false) === t;
const individuais = () => [...app.E.animais.values()].filter((a) => a.ativo !== false && !a.arquivado && !a.saiu && !a.lote).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const gruposDe = (a) => a.grupos || (a.grupo ? [a.grupo] : []);
export const nomesDeGrupo = () => [...new Set([...lista('gbicho'), ...[...app.E.animais.values()].filter((a) => a.ativo !== false).flatMap(gruposDe)])].filter((g) => !LEITE[g]);
const membros = (nome) => (LEITE[nome] ? vacas().filter((a) => noLeite(a, LEITE[nome])) : individuais().filter((a) => gruposDe(a).includes(nome)));

const linha = (nome) => { const l = membros(nome); return `<button data-a="ir" data-tela="grupo" data-id="${esc(nome)}"><span>${esc(nome)}<small>${l.length ? esc(l.map((a) => a.nome).join(', ')) : 'Ninguém ainda'}</small></span><span class="valor">${l.length}</span></button>`; };

export const TELAS = {
  grupos() {
    return { titulo: 'Grupos', corpo: `<button class="botao" data-a="novoGrupo">+ Novo grupo</button>
      ${vacas().length ? `<h2 class="titulo-grupo">Leite</h2><div class="lista">${Object.keys(LEITE).map(linha).join('')}</div>` : ''}
      <h2 class="titulo-grupo">Pasto, curral e outros</h2><div class="lista">${nomesDeGrupo().map(linha).join('') || '<p class="apoio">Nenhum grupo ainda.</p>'}</div>` };
  },
  grupo({ id }) {
    const todos = individuais().filter((a) => !LEITE[id] || daLeite(a)), dentro = new Set(membros(id).map((a) => a.aid));
    if (!todos.length) return { titulo: id, corpo: '<p class="apoio">Cadastre os animais primeiro.</p><button class="botao" data-a="ir" data-tela="novoAnimal">Cadastrar animal</button>' };
    return { titulo: id, formulario: true, corpo: `<form data-f="grupo">
      <p class="apoio">Marque quem faz parte.</p>${busca('nogrupo', 'Procurar animal')}
      <div class="fichas">${todos.map((a) => `<label ${achavel('nogrupo', `${a.nome} ${a.brinco || ''}`)}><input type="checkbox" name="aid" value="${a.aid}" ${dentro.has(a.aid) ? 'checked' : ''}><span>${esc(a.nome)}</span></label>`).join('')}</div>${nada('nogrupo')}
      <button class="botao">Salvar grupo</button></form>
      ${LEITE[id] ? '' : `<button class="link perigo" data-a="excluirGrupo" data-id="${esc(id)}">Excluir o grupo</button>`}` };
  },
};

export const ACOES = {
  novoGrupo() {
    folha(`<h2>Novo grupo</h2>${campo('Nome do grupo', 'nome', 'required maxlength="30" placeholder="Ex.: Pasto 1, Curral 2"')}<button class="botao">Criar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      if (Object.keys(LEITE).concat(nomesDeGrupo()).some((g) => simples(g) === simples(nome))) return torrada('Esse grupo já existe.');
      fechar(); await criarNaLista('gbicho', nome); app.ir('grupo', nome);
    });
  },
  excluirGrupo(b) {
    const nome = b.dataset.id;
    confirmar(`Excluir o grupo “${nome}”?`, 'Os animais continuam cadastrados.', 'Excluir', async () => {
      const saem = [...app.E.animais.values()].filter((a) => gruposDe(a).includes(nome)).map((a) => ({ tipo: 'animal', dados: { aid: a.aid, nome: a.nome, grupos: gruposDe(a).filter((g) => g !== nome), grupo: '' } }));
      if (saem.length && !await lancarVarios(saem, 'Grupo excluído')) return;
      if (await lancar('config', { [`gbicho:${simples(nome)}`]: false }, 'Grupo excluído')) app.concluir();
    });
  },
};

export const FORMULARIOS = {
  async grupo(f, { id }) {
    const marcados = new Set([...f.querySelectorAll('[name=aid]:checked')].map((x) => x.value));
    const antes = new Set(membros(id).map((a) => a.aid));
    const mudam = individuais().filter((a) => marcados.has(a.aid) !== antes.has(a.aid)).map((a) => {
      const entra = marcados.has(a.aid);
      const dados = LEITE[id] ? (entra ? { fase: 'leite', manha: LEITE[id][0], tarde: LEITE[id][1] } : { fase: '' })
        : { grupos: entra ? [...gruposDe(a), id] : gruposDe(a).filter((g) => g !== id), grupo: '' };
      return { tipo: 'animal', dados: { aid: a.aid, nome: a.nome, ...dados } };
    });
    if (!mudam.length || await lancarVarios(mudam, 'Grupo salvo')) app.concluir();
  },
};
