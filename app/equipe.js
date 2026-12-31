// Cadastro de funcionários: o administrador convida, a pessoa cria a senha.
import * as banco from './banco.js';
import { app, esc, simples, fichas, escolha, campo, folha, fechar, torrada, lancar, compartilhar, linkZap, filtrar } from './comum.js';
import { listaPessoas } from './pessoas.js';

export const NOMES = { vender: 'Vender', estoque: 'Estoque', encomendas: 'Encomendas', dinheiro: 'Dinheiro e loja toda', producao: 'Produção e colheita', animais: 'Animais', arquivar: 'Arquivar cadastros' };
export const colegas = () => banco.equipe.filter((m) => m.ativo);
export const SETORES = ['Loja', 'Sítio', 'Casa'];
export const GRUPOS = [...SETORES, 'Obras', 'Curral', 'Queijaria'];
const criadas = () => Object.entries(app.E.config).filter(([k]) => k.startsWith('funcao:')).map(([, v]) => v).filter(Boolean);
export const grupos = () => [...new Set([...GRUPOS, ...criadas(), ...[...banco.equipe, ...banco.convites].flatMap((m) => m.grupos || [])])].filter((g) => app.E.config[`funcao:${simples(g)}`] !== false);
export const novaFuncao = `<div class="nova-funcao"><button type="button" data-a="abrirFuncao">+ Adicionar</button><div hidden><input maxlength="20" placeholder="Nova função" aria-label="Nova função"><button type="button" data-a="criarFuncao">Salvar</button><button type="button" data-a="fecharFuncao">Cancelar</button></div></div>`;
export const meusGrupos = () => banco.situacao.sessao?.grupos || [];
export const marcas = (nome, opcoes, marcadas = []) => `<div class="fichas">${opcoes.map(([v, t]) => `<label><input type="checkbox" name="${nome}" value="${esc(v)}" ${marcadas.includes(v) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const marcadas = (f, nome) => [...f.querySelectorAll(`[name=${nome}]:checked`)].map((c) => c.value);
export const linkDe = (c) => new URL(`../equipe/?convite=${c.codigo}`, location.href).href;
const recado = (c) => `Olá, ${c.nome}! Toque no link, escreva o e-mail ${c.email} e crie sua senha: ${linkDe(c)}`;

const OLHO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
export const senha = (nome, rotulo, extra) => `<label class="campo">${rotulo}<span class="com-olho"><input name="${nome}" type="password" required ${extra}>
  <button type="button" data-a="verSenha" aria-label="Mostrar a senha" aria-pressed="false">${OLHO}</button></span></label>`;
const email = '<label class="campo">E-mail<input name="email" type="email" autocomplete="username" autocapitalize="none" required></label>';

/** Devolve a senha se as duas forem iguais. */
export function verificarSenhas(f) {
  const a = f.elements.senha.value;
  if (a.length < 6) return void torrada('Use pelo menos 6 letras ou números.');
  if (a !== f.elements.repete.value) return void torrada('As duas senhas estão diferentes.');
  return a;
}

export function formLogin(convite, novo, aviso) {
  return `<form data-f="${novo ? 'cadastro_' : 'login'}">${email}
    ${senha('senha', novo ? 'Crie uma senha (6 ou mais)' : 'Senha', novo ? 'minlength="6" autocomplete="new-password"' : 'autocomplete="current-password"')}
    ${novo ? senha('repete', 'Escreva a senha de novo', 'minlength="6" autocomplete="new-password"') : ''}
    <p class="negativo" role="alert">${esc(aviso)}</p><button class="botao">${novo ? 'Criar senha' : 'Entrar'}</button></form>${novo ? '' : '<button type="button" class="link" data-a="esqueciSenha">Esqueci a senha</button>'}
    ${convite ? `<button class="botao claro" data-a="trocarLogin" data-novo="${novo ? '' : '1'}">${novo ? 'Já tenho senha' : 'Primeiro acesso'}</button>` : ''}`;
}

// "Tudo" marca todas; "É administrador" também libera a Equipe.
const permissoes = (areas, admin, dele = []) => `${escolha('Onde trabalha', marcas('grupo', SETORES.map((g) => [g, g]), dele))}
  ${escolha('Funções (recebe as tarefas)', marcas('grupo', grupos().filter((g) => !SETORES.includes(g)).map((g) => [g, g]), dele) + novaFuncao)}
  ${escolha('Pode abrir no app', `<div class="fichas"><label><input type="checkbox" data-a="marcarTudo" ${banco.AREAS.every((a) => areas.includes(a)) ? 'checked' : ''}><span>Tudo</span></label>
  ${banco.AREAS.map((k) => `<label><input type="checkbox" name="area" value="${k}" ${areas.includes(k) ? 'checked' : ''}><span>${NOMES[k]}</span></label>`).join('')}</div><p class="apoio">Tarefas todos têm.</p>`)}
  ${escolha('É administrador?', fichas('adm', { nao: 'Não', sim: 'Sim (cadastra pessoas)' }, admin ? 'sim' : 'nao'))}`;
const lidas = (f) => { const admin = f.elements.adm.value === 'sim';
  return { admin, areas: admin ? [...banco.AREAS] : marcadas(f, 'area'), grupos: marcadas(f, 'grupo') }; };
const salvar = async (fn, texto, depois) => {
  try { await fn(); fechar(); app.desenhar(); if (texto) torrada(texto); depois?.(); } catch (e) { torrada(e.message); }
};
const mandar = (c) => folha(`<h2>Mande o link para ${esc(c.nome)}</h2><p class="apoio">Só funciona com o e-mail ${esc(c.email)}.</p><p class="copiar">${esc(linkDe(c))}</p>
  <a class="botao" target="_blank" rel="noopener" href="${esc(linkZap('', recado(c)))}">Mandar no WhatsApp</a><button type="button" class="botao claro" data-a="copiarConvite" data-id="${esc(c.email)}">Copiar ou compartilhar</button>`);
const convite = (email) => banco.convites.find((c) => c.email === email);

export const TELAS = {
  equipe() {
    return { titulo: 'Funcionários', corpo: listaPessoas() };
  },
  novoFuncionario() {
    return { titulo: 'Novo funcionário', formulario: true, corpo: `<form data-f="convite">
      ${campo('Nome', 'nome', 'required maxlength="40"')}${campo('E-mail da pessoa', 'email', 'type="email" autocapitalize="none" required')}
      ${permissoes([], false)}<button class="botao">Cadastrar e mandar o link</button></form>` };
  },
};

export const FORMULARIOS = {
  async convite(f) {
    const mail = f.elements.email.value.trim().toLowerCase();
    if (banco.equipe.some((m) => m.email === mail)) return torrada('Esse e-mail já tem cadastro. Toque na pessoa na lista.');
    if (banco.convites.some((c) => c.email === mail)) return torrada('Já há um convite para esse e-mail. Cancele o antigo antes.');
    if (!f.elements.nome.value.trim()) return torrada('Escreva o nome.');
    if (!/^\S+@\S+\.\S+$/.test(mail)) return torrada('Confira o e-mail.');
    const c = { email: mail, nome: f.elements.nome.value.trim(), codigo: banco.novoId(), ...lidas(f) };
    try { await banco.convidar(c); app.concluir(() => mandar(c)); } catch (e) { torrada(e.message); }
  },
};

// Marcar onde a pessoa trabalha já libera as telas de lá; dá para desmarcar depois.
const TELAS_DO_SETOR = { Loja: ['vender', 'estoque', 'encomendas', 'producao'], 'Sítio': ['producao', 'animais'] };
document.addEventListener('change', (ev) => {
  const c = ev.target;
  if (c.name !== 'grupo' || !c.checked) return;
  for (const a of TELAS_DO_SETOR[c.value] || []) { const x = c.form?.querySelector(`[name=area][value=${a}]`); if (x) x.checked = true; }
});

export const ACOES = {
  esqueciSenha() {
    folha(`<h2>Esqueci a senha</h2>${email}<button class="botao">Mandar link no e-mail</button>`, async (f) => {
      try { await banco.recuperar(f.elements.email.value.trim().toLowerCase(), location.href.split(/[?#]/)[0]); fechar(); torrada('Se o e-mail existir, o link chega em instantes.'); } catch (e) { torrada(e.message); }
    });
  },
  abrirFuncao(b) { b.hidden = true; b.nextElementSibling.hidden = false; b.nextElementSibling.querySelector('input').focus(); },
  fecharFuncao(b) { const c = b.parentElement; c.hidden = true; c.previousElementSibling.hidden = false; c.querySelector('input').value = ''; },
  async criarFuncao(b) {
    const caixa = b.closest('.nova-funcao'), nome = caixa.querySelector('input').value.trim();
    if (!nome) return torrada('Escreva o nome da função.');
    const fichasDela = [...caixa.parentElement.querySelectorAll('.fichas')].pop(), igual = [...fichasDela.querySelectorAll('input')].find((c) => simples(c.value) === simples(nome));
    if (igual) igual.checked = true;
    else {
      fichasDela.insertAdjacentHTML('beforeend', `<label><input type="checkbox" name="grupo" value="${esc(nome)}" checked><span>${esc(nome)}</span></label>`);
      filtrar(fichasDela.parentElement);
      if (banco.admin()) await lancar('config', { [`funcao:${simples(nome)}`]: nome }, 'Função criada');
    }
    this.fecharFuncao(b);
    caixa.dispatchEvent(new Event('change', { bubbles: true }));
  },
  marcarTudo(b) { for (const c of b.closest('.fichas').querySelectorAll('[name=area]')) c.checked = b.checked; },
  verSenha(b) {
    const c = b.parentElement.querySelector('input'), ver = c.type === 'password';
    c.type = ver ? 'text' : 'password'; b.setAttribute('aria-pressed', ver);
  },
  copiarConvite(b) { compartilhar(recado(convite(b.dataset.id))); },
  abrirConvite(b) {
    const c = convite(b.dataset.id);
    folha(`<h2>${esc(c.nome)}</h2><p class="apoio">${esc(c.email)}</p>${permissoes(c.areas, c.admin, c.grupos)}<button class="botao">Salvar e mandar o link</button>
      <button type="button" class="botao perigo" data-a="apagarConvite" data-id="${esc(c.email)}">Cancelar convite</button>`, (f) => {
      const novo = { email: c.email, nome: c.nome, codigo: c.codigo, ...lidas(f) };
      salvar(() => banco.convidar(novo), '', () => mandar(novo));
    });
  },
  apagarConvite(b) { salvar(() => banco.cancelarConvite(b.dataset.id), 'Convite cancelado'); },
  mudarMembro(b) {
    const m = banco.equipe.find((x) => x.user_id === b.dataset.id);
    folha(`<h2>${esc(m.nome)}</h2><p class="apoio">${esc(m.email)}</p>${permissoes(m.areas, m.admin, m.grupos)}
      <button class="botao">${m.ativo ? 'Salvar' : 'Liberar'}</button>
      <div class="duas"><button type="button" class="botao claro" data-a="senhaMembro" data-id="${m.user_id}">Trocar senha</button><button type="button" class="botao claro" data-a="emailMembro" data-id="${m.user_id}">Trocar e-mail</button></div>
      ${m.ativo ? `<button type="button" class="botao perigo" data-a="bloquearMembro" data-id="${m.user_id}">Bloquear</button>` : ''}`,
    (f) => salvar(() => banco.mudarMembro(m.user_id, { ativo: true, arquivado: false, ...lidas(f) }), 'Salvo'));
  },
  bloquearMembro(b) { salvar(() => banco.mudarMembro(b.dataset.id, { ativo: false, admin: false }), 'Bloqueado'); },
};
