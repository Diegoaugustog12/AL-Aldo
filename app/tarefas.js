// Tarefas do sítio: agenda por dia, prioridade e o que precisa ter em mãos.
import { diaLocal, somarDias, diasAte } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, simples, dia, filtros, achavel, nada, dataBr, prazo, fichas, grupo, campo, folha, fechar, confirmar, lancar, lancarVarios, torrada, icone, escolha, resumirEscolhas, quem } from './comum.js';
import { entender } from './fala.js';
import { formatar, ouvir } from './voz.js';
import { abas, calendario, perguntarCalendario, cartaLembrete, lembretesAbertos } from './sitio.js';
import { cartaAvisos } from './avisos.js';
import { arquivados } from './segurar.js';
import { camposRepetir, lerRepetir, outroHorario, proxima, resumo, regraAgenda } from './repetir.js';
import { colegas, grupos, meusGrupos, marcas, marcadas, novaFuncao } from './equipe.js';

const ANTES = { 0: 'Na hora', 10: '10 min antes', 60: '1 hora antes', 1440: '1 dia antes', 10080: '1 semana antes' };
const campoAntes = (t) => grupo('Avisar', fichas('antes', ANTES, String(t?.antes || 0)));
export const PRIORIDADES = { baixa: 'Pequena', media: 'Média', alta: 'Urgente' };
const PESO = { alta: 0, media: 1, baixa: 2 };
const minha = (t) => t.todos || t.de === banco.meuId() || t.pessoas.includes(banco.meuId()) || t.grupos.some((g) => meusGrupos().includes(g));
const visiveis = () => [...app.E.tarefas.values()].filter((t) => !t.apagada && !t.arquivado && (banco.admin() || minha(t)));
export const abertas = () => visiveis().filter((t) => !t.feito)
  .sort((a, b) => PESO[a.prioridade] - PESO[b.prioridade] || (a.data || '9').localeCompare(b.data || '9'));
const nomeDe = (uid) => (uid === banco.meuId() ? 'você' : colegas().find((m) => m.user_id === uid)?.nome);
const destino = (t) => (t.todos ? ['Todos'] : [...t.grupos, ...t.pessoas.map(nomeDe).filter(Boolean)]);
const chave = (s) => simples(s).replace(/\s+/g, '-');
// Só há o que escolher quando existe equipe.
const comEquipe = () => banco.temNuvem && colegas().length > 0;
const podeMudar = (t) => banco.admin() || t.de === banco.meuId();
function paraQuem(t) {
  const n = (g) => colegas().filter((m) => m.grupos?.includes(g)).length;
  if (!banco.admin()) return grupo('Para quem', marcas('grupo', meusGrupos().map((g) => [g, g]), t?.grupos)) + '<p class="apoio">Sem marcar, fica só para você. O administrador vê.</p>';
  const todos = marcas('todos', [['sim', 'Todos']], !t || t.todos ? ['sim'] : []);
  const ordem = ['Sítio', 'Casa', 'Loja'], funcoes = [...ordem, ...grupos().filter((g) => !ordem.includes(g))].filter((g) => grupos().includes(g));
  const pessoas = (l) => marcas('pessoa', l.map((m) => [m.user_id, m.nome]), t?.pessoas);
  const porLocal = [...ordem.map((s) => [s, colegas().filter((m) => m.grupos?.includes(s))]), ['Outros', colegas().filter((m) => !ordem.some((s) => m.grupos?.includes(s)))]]
    .filter(([, l]) => l.length).map(([s, l]) => `<small class="apoio">${s}</small>${pessoas(l)}`).join('');
  return escolha('Para qual função', todos + marcas('grupo', funcoes.map((g) => [g, `${g} (${n(g)})`]), t?.grupos) + novaFuncao)
    + escolha('Para quem', todos + porLocal);
}
// Devolve o destino marcado, ou null se o administrador não escolheu ninguém.
function lerDestino(f) {
  const d = { todos: marcadas(f, 'todos').length > 0, grupos: [...new Set(marcadas(f, 'grupo'))], pessoas: [...new Set(marcadas(f, 'pessoa'))] };
  if (d.todos) return { todos: true, grupos: [], pessoas: [] };
  if (!banco.admin()) return { ...d, pessoas: d.grupos.length ? [] : [banco.meuId()] };
  return d.grupos.length || d.pessoas.length ? d : null;
}
export const falta = (t) => t.itens.filter((i) => !i.ok).map((i) => i.nome);
const tarefa = (tid) => app.E.tarefas.get(tid);
const naAgenda = (t) => ({ rid: t.tid, antes: t.antes, data: t.data, hora: t.hora, horas: t.horas, regra: regraAgenda(t.rep), texto: t.texto, nota: t.itens.map((i) => i.nome).join(', ') });
const item = (nome, ok = false) => `<button type="button" class="preciso" data-a="tenho_" data-nome="${esc(nome)}" aria-pressed="${ok}">${esc(nome)}</button>`;
const naTela = (f) => [...f.querySelectorAll('.preciso')].map((b) => ({ nome: b.dataset.nome, ok: b.getAttribute('aria-pressed') === 'true' }));
function juntar(f, texto) { f.querySelector('.precisos').insertAdjacentHTML('beforeend', linhas(texto).map((n) => item(n)).join('')); }
const linhas = (texto) => texto.split(/[\n,;]+/).map((s) => s.trim().slice(0, 40)).filter(Boolean);

// Vacinas, partos e avisos do sítio aparecem no mesmo lugar, os atrasados e de hoje primeiro.
function doSitio() {
  const l = lembretesAbertos().filter((x) => diasAte(x.data) <= 30);
  return l.length ? `<h2 class="titulo-grupo">Do sítio</h2>${l.map(cartaLembrete).join('')}<button class="link" data-a="ir" data-tela="lembretes">Vacinas e avisos ›</button>` : '';
}
export function linha(t) {
  const para = comEquipe() ? destino(t) : [];
  const quem = !comEquipe() ? '' : `${para.length ? `para ${esc(para.join(', '))}` : 'sem destino'}${t.de && t.de !== banco.meuId() ? ` · por ${esc(colegas().find((m) => m.user_id === t.de)?.nome || quem(t.por))}` : ''}`;
  const quando = [t.data ? `${prazo(t.data)} · ${dataBr(t.data)}` : '', t.hora, resumo(t)].filter(Boolean).join(' · ');
  const n = falta(t).length;
  return `<div class="tarefa ${t.prioridade}" ${achavel('tarefas', t.texto, [...t.grupos, ...t.pessoas].map(chave).join(' '))}><button class="marca" data-a="tarefaFeita" data-id="${t.tid}" aria-label="Feito: ${esc(t.texto)}"></button>
    <div class="corpo"><button class="nome" ${podeMudar(t) ? `data-a="mudarTarefa" data-id="${t.tid}" data-segurar="tarefa:${t.tid}"` : ''}>${esc(t.texto)}${n ? ` <em class="selo importante">falta ${n}</em>` : ''}${quando ? `<small class="${diasAte(t.data) < 0 ? 'negativo' : ''}">${quando}</small>` : ''}${quem ? `<small>${quem}</small>` : ''}${t.ultima ? `<small>última: ${dia(t.ultima.em)}</small>` : ''}</button>
    ${t.itens.length ? `<div class="precisos">${t.itens.map((i, n) => `<button class="preciso" data-a="marcarItem" data-id="${t.tid}" data-n="${n}" aria-pressed="${i.ok}">${esc(i.nome)}</button>`).join('')}</div>` : ''}</div></div>`;
}
// Quem fez o quê nos últimos 7 dias.
function feitas() {
  const lista = visiveis().filter((t) => t.feito && t.feitoEm && diasAte(diaLocal(new Date(t.feitoEm))) >= -7).sort((a, b) => b.feitoEm.localeCompare(a.feitoEm));
  return lista.length ? `<details class="dias"><summary>Feitas (${lista.length})</summary><div class="lista">${lista.map((t) => `<button data-a="reabrirTarefa" data-id="${t.tid}"><span>${esc(t.texto)}<small>feita por ${esc(quem(t.feitoPor))} · ${dia(t.feitoEm)}</small></span><span class="valor">Voltar</span></button>`).join('')}</div></details>` : '';
}
function filtroDestino(lista) {
  if (!banco.admin() || !comEquipe()) return '';
  const usados = new Map(lista.flatMap((t) => [...t.grupos.map((g) => [chave(g), esc(g)]), ...t.pessoas.map((u) => [chave(u), esc(nomeDe(u) || '?')])]));
  if (app.filtro.tarefas && !usados.has(app.filtro.tarefas)) app.filtro.tarefas = '';
  return usados.size ? filtros('tarefas', { '': 'Todas', ...Object.fromEntries(usados) }) : '';
}

const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const TELAS = {
  tarefas() {
    const lista = abertas();
    return { titulo: 'Tarefas', corpo: `${(banco.pode('producao') || banco.pode('animais')) ? abas('tarefas', { areaSitio: 'Sítio', tarefas: 'Tarefas' }) : ''}${cartaAvisos()}
      <button class="botao" data-a="ir" data-tela="novaTarefa">Nova tarefa</button>${filtroDestino(lista)}${banco.pode('animais') || banco.pode('dinheiro') ? doSitio() : ''}
      ${['alta', 'media', 'baixa'].map((p) => { const l = lista.filter((t) => t.prioridade === p); return l.length ? `<h2 class="titulo-grupo prio ${p}">${PRIORIDADES[p]}</h2><div class="lista">${l.map(linha).join('')}</div>` : ''; }).join('')
        || '<p class="apoio">Nenhuma tarefa esperando.</p>'}${nada('tarefas')}${feitas()}${arquivados('tarefa', [...app.E.tarefas.values()].filter((t) => t.arquivado && !t.apagada && podeMudar(t)))}` };
  },
  novaTarefa() {
    return { titulo: 'Nova tarefa', formulario: true, corpo: `<form data-f="tarefa">
      <div class="com-mic">${campo('Qual é a tarefa?', 'texto', `required maxlength="60" placeholder="Ex.: limpar o chiqueiro"`)}${Ouvido ? `<button type="button" class="mic" data-a="falarTarefa" aria-label="Falar a tarefa" aria-pressed="false">${icone('microfone')}</button>` : ''}</div>
      ${comEquipe() ? paraQuem() : ''}
      ${grupo('Importância', fichas('prioridade', PRIORIDADES, 'media'))}
      ${campo('Dia (se quiser)', 'data', `type="date" min="${diaLocal()}"`)}${camposRepetir()}${campoAntes()}
      <div class="com-mic">${campo('Checklist', 'novoItem', 'maxlength="40" placeholder="Ex.: martelo" enterkeyhint="done"')}<button type="button" class="mic" data-a="porItem" aria-label="Pôr na lista">${icone('mais')}</button></div>
      <div class="precisos"></div>
      <button class="botao">Salvar</button></form>` };
  },
};

export const FORMULARIOS = {
  async tarefa(f) {
    const texto = f.elements.texto.value.trim();
    if (!texto) return;
    const quando = lerRepetir(f);
    if (!quando) return;
    const para = comEquipe() ? lerDestino(f) : {};
    if (!para) return torrada('Escolha para quem é a tarefa.');
    const d = { tid: banco.novoId(), texto, ...quando, antes: Number(f.elements.antes.value), ...para, de: banco.meuId(), prioridade: f.elements.prioridade.value, itens: [...naTela(f), ...linhas(f.elements.novoItem.value).map((nome) => ({ nome, ok: false }))] };
    if (await lancar('tarefa', d, 'Tarefa anotada')) app.concluir(d.data ? () => perguntarCalendario(naAgenda(d)) : undefined);
  },
};

export const ACOES = {
  outroHorario,
  porItem(b) { const c = b.form.elements.novoItem; juntar(b.form, c.value); c.value = ''; c.focus(); },
  tenho_(b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); },
  falarTarefa(b) {
    const f = b.form;
    ouvir(b, (frase) => {
      if (!f.isConnected) return;
      const dito = formatar(frase), t = entender(dito);
      f.elements.texto.value = t.texto;
      f.elements.data.value = t.data === diaLocal() && !/\bhoje\b/i.test(dito) ? '' : t.data;
      f.querySelector(`[name=prioridade][value=${t.prioridade}]`).checked = true;
      if (t.itens.length) juntar(f, t.itens.join('\n'));
      torrada('Confira e toque em Salvar.');
    }, torrada);
  },
  async marcarItem(b) {
    const n = Number(b.dataset.n);
    await lancar('tarefa', { tid: b.dataset.id, marca: { n, ok: !tarefa(b.dataset.id).itens[n].ok } });
  },
  async tarefaFeita(b) {
    const t = tarefa(b.dataset.id);
    if (t.rep?.ate && proxima(t).data > t.rep.ate) return void await lancar('tarefa', { tid: t.tid, feito: true }, 'Feita. O período terminou.');
    if (!t.rep) return void await lancar('tarefa', { tid: t.tid, feito: true }, 'Tarefa feita');
    const p = proxima(t);
    await lancar('tarefa', { tid: t.tid, fez: true, ...p }, `Feita. Próxima: ${dataBr(p.data)} ${p.hora}`);
  },
  async reabrirTarefa(b) { await lancar('tarefa', { tid: b.dataset.id, feito: false }, 'Voltou para a lista'); },
  agendarTarefa(b) {
    if (app.previa) return torrada('Na prévia a agenda não abre.');
    calendario(naAgenda(tarefa(b.dataset.id)));
  },
  mudarTarefa(b) {
    const t = tarefa(b.dataset.id);
    folha(`<h2>${esc(t.texto)}</h2>${campo('O que fazer', 'nome', `required maxlength="60" value="${esc(t.texto)}"`)}${campo('Dia (se quiser)', 'data', `type="date" value="${t.data}"`)}${camposRepetir(t)}${campoAntes(t)}
      ${grupo('Importância', fichas('prioridade', PRIORIDADES, t.prioridade))}
      ${comEquipe() ? paraQuem(t) : ''}
      ${campo('Colocar mais coisas na lista', 'mais', 'maxlength="120" placeholder="Ex.: serrote, luva"')}<button class="botao">Salvar</button>
      <div class="duas">${t.data ? `<button type="button" class="botao claro" data-a="agendarTarefa" data-id="${t.tid}">Pôr na agenda</button>` : ''}<button type="button" class="botao claro" data-a="apagarTarefa" data-id="${t.tid}">Apagar</button></div>`, async (f) => {
      const quando = lerRepetir(f);
      if (!quando) return;
      const d = { tid: t.tid, nome: f.elements.nome.value.trim() || t.texto, ...quando, antes: Number(f.elements.antes.value), prioridade: f.elements.prioridade.value, mais: linhas(f.elements.mais.value) };
      const para = comEquipe() ? lerDestino(f) : null;
      if (comEquipe() && !para) return torrada('Escolha para quem é a tarefa.');
      const igual = (a, b) => JSON.stringify([a.todos, [...a.grupos].sort(), [...a.pessoas].sort()]) === JSON.stringify([b.todos, [...b.grupos].sort(), [...b.pessoas].sort()]);
      fechar();
      if (!para || igual(para, t)) return void lancar('tarefa', d, 'Tarefa mudada');
      await lancarVarios([{ tipo: 'tarefa', dados: { tid: t.tid, apagada: true } }, { tipo: 'tarefa', dados: { tid: banco.novoId(), texto: d.nome, antes: d.antes, data: d.data, hora: d.hora, rep: d.rep, horas: d.horas, prioridade: d.prioridade,
        itens: [...t.itens, ...d.mais.map((nome) => ({ nome, ok: false }))], ...para, de: t.de || banco.meuId(), por: t.por } }], 'Tarefa mudada');
    });
  },
  apagarTarefa(b) {
    const t = tarefa(b.dataset.id);
    confirmar(`Apagar ${t.texto}?`, 'Ela sai da lista.', 'Apagar', () => lancar('tarefa', { tid: t.tid, apagada: true }, 'Tarefa apagada'));
  },
};

// Quem tem duas funções aparece duas vezes: as marcas andam juntas. "Todos" não se mistura com nomes.
globalThis.document?.addEventListener('change', (ev) => {
  const c = ev.target, f = c.form;
  if (!f?.querySelector('[name=todos]') || !['todos', 'grupo', 'pessoa'].includes(c.name)) return;
  for (const x of f.querySelectorAll(`[name=${c.name}]`)) if (x.value === c.value) x.checked = c.checked;
  if (c.checked) for (const x of f.querySelectorAll(c.name === 'todos' ? '[name=grupo], [name=pessoa]' : '[name=todos]')) x.checked = false;
  resumirEscolhas(f);
});

// Enter no "Checklist" põe na lista em vez de salvar a tarefa.
globalThis.document?.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.name !== 'novoItem') return;
  e.preventDefault(); juntar(e.target.form, e.target.value); e.target.value = '';
});

// Com o app aberto, avisa na hora da tarefa. Com ele fechado, quem toca é a agenda do celular.
const avisadas = new Set();
setInterval(() => {
  if (!app.E) return;
  const agora = new Date();
  for (const t of abertas()) {
    const marca = t.tid + t.data + t.hora;
    if (!t.data || !t.hora || avisadas.has(marca)) continue;
    const passou = agora - new Date(`${t.data}T${t.hora}`) + (t.antes || 0) * 60000;
    if (passou < 0 || passou > 12 * 3600000) continue;
    avisadas.add(marca); navigator.vibrate?.(300); torrada(`Hora: ${t.texto}`);
  }
}, 30000);
