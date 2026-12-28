// Pessoas do app: lista, página de cada uma, apelido, arquivar e excluir.
import * as banco from './banco.js';
import { app, esc, campo, folha, fechar, torrada, confirmar } from './comum.js';
import { NOMES } from './equipe.js';
import { trocarSenha, trocarEmail } from './perfil.js';

const achar = (id) => banco.equipe.find((m) => m.user_id === id);
const papel = (m) => (m.admin ? 'Administrador' : [...(m.grupos || []), ...m.areas.map((a) => NOMES[a]).filter(Boolean)].join(', ') || 'Só tarefas');
const linha = (m) => `<button data-a="verPessoa" data-id="${m.user_id}" data-segurar="${m.user_id}"><span>${esc(m.nome)}${m.user_id === banco.meuId() ? ' (você)' : ''}<small>${esc([m.email, papel(m), m.arquivado ? 'Arquivado' : m.ativo ? '' : 'Sem acesso'].filter(Boolean).join(' · '))}</small></span></button>`;
const bloco = (titulo, itens) => (itens.length ? `<h2 class="titulo-grupo">${titulo}</h2><div class="lista">${itens.join('')}</div>` : '');

export function listaPessoas() {
  const admin = banco.admin(), ativos = banco.equipe.filter((m) => m.ativo), arquivados = banco.equipe.filter((m) => m.arquivado);
  return (admin ? '<button class="botao claro" data-a="ir" data-tela="novoFuncionario">+ Cadastrar funcionário</button>' : '')
    + (admin ? bloco('Falta criar a senha', banco.convites.map((c) => `<button data-a="abrirConvite" data-id="${esc(c.email)}"><span>${esc(c.nome)}<small>${esc(c.email)}</small></span></button>`)) : '')
    + bloco('Pessoas', ativos.map(linha))
    + (admin ? bloco('Sem acesso', banco.equipe.filter((m) => !m.ativo && !m.arquivado).map(linha)) : '')
    + (admin && arquivados.length ? `<details class="dias"><summary>Arquivados (${arquivados.length})</summary><div class="lista">${arquivados.map(linha).join('')}</div></details>` : '')
    + (admin && ativos.length > 1 ? '<p class="apoio">Toque para abrir. Segure para mais opções.</p>' : '');
}

export const TELAS = {
  pessoa({ id }) {
    const m = achar(id);
    if (!m) return { titulo: 'Pessoa', corpo: '<p class="apoio">Essa pessoa não está mais no app.</p>' };
    const eu = id === banco.meuId(), admin = banco.admin() && !eu;
    const info = [['Nome de cadastro', m.nome_real || m.nome], ['E-mail', m.email], ['Acesso', m.arquivado ? 'Arquivado' : m.ativo ? 'Liberado' : 'Sem acesso'], ['Funções', (m.grupos || []).join(', ')], ['Pode abrir', m.admin ? 'Tudo (administrador)' : m.areas.map((a) => NOMES[a]).filter(Boolean).join(', ') || 'Só tarefas']];
    const botao = (acao, texto, classe = 'claro') => `<button class="botao ${classe}" data-a="${acao}" data-id="${id}">${texto}</button>`;
    return { titulo: esc(m.nome), corpo: `<div class="carta">${info.filter(([, v]) => v).map(([n, v]) => `<div class="linha"><span>${n}</span><b>${esc(v)}</b></div>`).join('')}</div>
      ${eu ? '' : botao('apelidar', 'Nome que aparece para mim', '')}
      ${admin ? `${botao('mudarMembro', 'Funções e permissões')}${botao('senhaMembro', 'Trocar senha')}${botao('emailMembro', 'Trocar e-mail')}${botao('arquivar', m.arquivado ? 'Desarquivar' : 'Arquivar')}${botao('excluirPessoa', 'Excluir', 'perigo')}` : ''}` };
  },
};

const tentar = async (fn, texto) => { try { await fn(); fechar(); torrada(texto); app.desenhar(); return true; } catch (e) { torrada(e.message); return false; } };

export const ACOES = {
  verPessoa(b) { fechar(); app.ir('pessoa', b.dataset.id); },
  // Aberto ao segurar o dedo sobre a pessoa.
  opcoesPessoa(id) {
    const m = achar(id);
    if (!m || !banco.admin() || id === banco.meuId()) return false;
    folha(`<h2>${esc(m.nome)}</h2><button type="button" class="botao" data-a="verPessoa" data-id="${id}">Modificar</button>
      <button type="button" class="botao claro" data-a="arquivar" data-id="${id}">${m.arquivado ? 'Desarquivar' : 'Arquivar'}</button>
      <button type="button" class="botao perigo" data-a="excluirPessoa" data-id="${id}">Excluir</button>`);
    return true;
  },
  apelidar(b) {
    const m = achar(b.dataset.id);
    folha(`<h2>Como você chama?</h2>${campo('Nome para mim', 'apelido', `maxlength="40" value="${esc(m.nome)}" placeholder="${esc(m.nome_real || '')}"`, 'Só você vê. Vazio volta ao nome de cadastro.')}<button class="botao">Salvar</button>`,
      (f) => tentar(() => banco.apelidar(m.user_id, f.elements.apelido.value.trim()), 'Salvo'));
  },
  arquivar(b) {
    const m = achar(b.dataset.id), volta = m.arquivado;
    fechar();
    confirmar(`${volta ? 'Desarquivar' : 'Arquivar'} ${m.nome}?`, volta ? 'Volta a ter acesso.' : 'Perde o acesso e vai para Arquivados.', volta ? 'Desarquivar' : 'Arquivar',
      () => tentar(() => banco.mudarMembro(m.user_id, { ativo: Boolean(volta), arquivado: !volta }), volta ? 'Desarquivado' : 'Arquivado'));
  },
  excluirPessoa(b) {
    const m = achar(b.dataset.id);
    fechar();
    confirmar(`Excluir ${m.nome}?`, 'Apaga o login. O que a pessoa lançou continua. Não dá para desfazer.', 'Excluir', async () => {
      if (await tentar(() => banco.excluirConta(m.user_id), 'Excluído') && app.aqui().tela === 'pessoa') app.voltar();
    });
  },
};
