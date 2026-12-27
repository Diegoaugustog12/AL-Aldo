// Cadastro de quem usa o app e o que cada um pode fazer.
import * as banco from './banco.js';
import { app, esc, fichas, grupo, campo, folha, fechar, torrada } from './comum.js';

export const NOMES = { vender: 'Vender', loja: 'Loja', sitio: 'Sítio' };
export const colegas = () => banco.equipe.filter((m) => m.ativo);
export const esperando = () => (banco.admin() ? banco.equipe.filter((m) => !m.ativo && m.pedido) : []);
const funcao = (m) => (!m.ativo ? (m.pedido ? `Pediu: ${NOMES[m.pedido]}` : 'Sem acesso') : m.admin ? 'Administrador' : m.areas.map((a) => NOMES[a]).join(', ') || 'Só tarefas');

export function formLogin(novo, aviso) {
  return `<form data-f="${novo ? 'cadastro_' : 'login'}">
    ${novo ? campo('Seu nome', 'nome', 'required maxlength="40" autocomplete="name"') : ''}
    <label class="campo">E-mail<input name="email" type="email" autocomplete="username" required></label>
    <label class="campo">${novo ? 'Crie uma senha' : 'Senha'}<input name="senha" type="password" ${novo ? 'minlength="6" autocomplete="new-password"' : 'autocomplete="current-password"'} required></label>
    ${novo ? grupo('Onde vai trabalhar', fichas('pedido', NOMES, 'vender')) : ''}
    <p class="negativo" role="alert">${esc(aviso)}</p><button class="botao">${novo ? 'Criar cadastro' : 'Entrar'}</button></form>
    <button class="botao claro" data-a="trocarLogin" data-novo="${novo ? '' : '1'}">${novo ? 'Já tenho cadastro' : 'Criar cadastro'}</button>`;
}

export const TELAS = {
  equipe() {
    const linha = (m) => (m.user_id === banco.meuId() ? `<div class="linha-fixa"><span>${esc(m.nome)} (você)<small>${funcao(m)}</small></span></div>`
      : `<button data-a="mudarMembro" data-id="${m.user_id}"><span>${esc(m.nome)}<small>${esc(m.email)} · ${funcao(m)}</small></span></button>`);
    const bloco = (titulo, lista) => (lista.length ? `<h2 class="titulo-grupo">${titulo}</h2><div class="lista">${lista.map(linha).join('')}</div>` : '');
    return { titulo: 'Equipe', corpo: bloco('Esperando liberação', esperando()) + bloco('Liberados', colegas()) + bloco('Bloqueados', banco.equipe.filter((m) => !m.ativo && !m.pedido))
      + '<p class="apoio">Para entrar alguém: abra o app no celular da pessoa e toque em Criar cadastro. Depois libere aqui.</p>' };
  },
};

export const ACOES = {
  mudarMembro(b) {
    const m = banco.equipe.find((x) => x.user_id === b.dataset.id), novo = !m.ativo;
    const areas = novo && !m.areas.length ? [m.pedido || 'vender'] : m.areas;
    const salvar = async (dados, texto) => {
      try { await banco.mudarMembro(m.user_id, dados); fechar(); app.desenhar(); torrada(texto); } catch (e) { torrada(e.message); }
    };
    folha(`<h2>${esc(m.nome)}</h2><p class="apoio">${esc(m.email)}</p>
      ${grupo('Pode usar', `<div class="fichas">${Object.entries(NOMES).map(([k, n]) => `<label><input type="checkbox" name="area" value="${k}" ${areas.includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>`)}
      ${grupo('É administrador?', fichas('adm', { nao: 'Não', sim: 'Sim, pode tudo' }, m.admin ? 'sim' : 'nao'))}
      <button class="botao">${novo ? 'Liberar' : 'Salvar'}</button>
      <button type="button" class="botao perigo" data-a="bloquearMembro" data-id="${m.user_id}">${novo ? 'Recusar' : 'Bloquear'}</button>`, (f) => salvar(
      { ativo: true, pedido: m.pedido || 'vender', admin: f.elements.adm.value === 'sim', areas: [...f.querySelectorAll('[name=area]:checked')].map((c) => c.value) }, novo ? 'Liberado' : 'Salvo'));
  },
  async bloquearMembro(b) {
    try { await banco.mudarMembro(b.dataset.id, { ativo: false, admin: false, areas: [], pedido: '' }); fechar(); app.desenhar(); torrada('Bloqueado'); } catch (e) { torrada(e.message); }
  },
};
