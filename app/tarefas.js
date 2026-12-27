// Tarefas do sítio: agenda por dia, prioridade e o que precisa ter em mãos.
import { diaLocal, somarDias, diasAte } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, dataBr, prazo, fichas, grupo, campo, folha, fechar, confirmar, lancar, torrada, icone } from './comum.js';
import { entender } from './fala.js';
import { abas, calendario, perguntarCalendario } from './sitio.js';

export const PRIORIDADES = { baixa: 'Pequena', media: 'Média', alta: 'Urgente' };
const PESO = { alta: 0, media: 1, baixa: 2 };
const MODELOS = {
  rocar: ['Roçar', 'Roçadeira\nGasolina\nÓleo 2 tempos\nFio ou lâmina\nÓculos de proteção'],
  cerca: ['Arrumar a cerca', 'Arame\nPrego ou grampo\nMartelo\nAlicate\nMourão'],
};

export const abertas = () => [...app.E.tarefas.values()].filter((t) => !t.feito && !t.apagada)
  .sort((a, b) => PESO[a.prioridade] - PESO[b.prioridade] || (a.data || '9').localeCompare(b.data || '9'));
export const falta = (t) => t.itens.filter((i) => !i.ok).map((i) => i.nome);
const tarefa = (tid) => app.E.tarefas.get(tid);
const naAgenda = (t) => ({ rid: t.tid, data: t.data, texto: t.texto, nota: t.itens.map((i) => i.nome).join(', ') });
const linhas = (texto) => texto.split(/[\n,;]+/).map((s) => s.trim().slice(0, 40)).filter(Boolean);

function linha(t) {
  const quando = t.data ? `${prazo(t.data)} · ${dataBr(t.data)}` : '';
  return `<div class="tarefa ${t.prioridade}"><button class="marca" data-a="tarefaFeita" data-id="${t.tid}" aria-label="Feito: ${esc(t.texto)}"></button>
    <div class="corpo"><button class="nome" data-a="mudarTarefa" data-id="${t.tid}">${esc(t.texto)}${quando ? `<small class="${diasAte(t.data) < 0 ? 'negativo' : ''}">${quando}</small>` : ''}</button>
    ${t.itens.length ? `<div class="marcar">${t.itens.map((i, n) => `<button data-a="marcarItem" data-id="${t.tid}" data-n="${n}" aria-pressed="${i.ok}">${i.ok ? '☑' : '☐'} ${esc(i.nome)}</button>`).join('')}</div>` : ''}</div></div>`;
}

const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
let ouvindo = null;
export const TELAS = {
  tarefas() {
    const lista = abertas();
    return { titulo: 'Tarefas', corpo: `${abas('tarefas', { areaSitio: 'Sítio', tarefas: 'Tarefas' })}
      <button class="botao" data-a="ir" data-tela="novaTarefa">Adicionar tarefa</button>
      ${['alta', 'media', 'baixa'].map((p) => { const l = lista.filter((t) => t.prioridade === p); return l.length ? `<h2 class="titulo-grupo">${PRIORIDADES[p]}</h2><div class="lista">${l.map(linha).join('')}</div>` : ''; }).join('')
        || '<p class="apoio">Nenhuma tarefa esperando.</p>'}` };
  },
  novaTarefa({ id }) {
    const [texto, itens] = MODELOS[id] || ['', ''];
    const pronta = (m, nome) => `<button type="button" class="botao claro" data-a="modelo" data-id="${m}">${nome}</button>`;
    return { titulo: 'Adicionar tarefa', formulario: true, corpo: `<form data-f="tarefa">
      <div class="com-mic">${campo('O que fazer', 'texto', `required maxlength="60" value="${esc(texto)}" placeholder="Ex.: limpar o chiqueiro"`)}${Ouvido ? `<button type="button" class="mic" data-a="falarTarefa" aria-label="Falar a tarefa" aria-pressed="false">${icone('microfone')}</button>` : ''}</div>
      <div class="duas">${pronta('rocar', 'Roçar')}${pronta('cerca', 'Arrumar cerca')}</div>
      ${grupo('Importância', fichas('prioridade', PRIORIDADES, 'media'))}
      ${campo('Dia (se quiser)', 'data', `type="date" min="${diaLocal()}"`)}
      <label class="campo">Ferramentas (se quiser)<small>Um em cada linha</small><textarea name="itens" rows="3" placeholder="Martelo&#10;Prego">${esc(itens)}</textarea></label>
      <button class="botao">Salvar</button></form>` };
  },
};

export const FORMULARIOS = {
  async tarefa(f) {
    const texto = f.elements.texto.value.trim(), data = f.elements.data.value;
    if (!texto) return;
    const d = { tid: banco.novoId(), texto, data, prioridade: f.elements.prioridade.value, itens: linhas(f.elements.itens.value) };
    if (await lancar('tarefa', d, 'Tarefa anotada')) app.concluir(data ? () => perguntarCalendario(naAgenda(d)) : undefined);
  },
};

export const ACOES = {
  modelo(b) {
    const [texto, itens] = MODELOS[b.dataset.id];
    b.form.elements.texto.value = texto; b.form.elements.itens.value = itens;
  },
  falarTarefa(b) {
    if (ouvindo) return ouvindo.stop();
    const f = b.form, rec = new Ouvido(), parar = () => { ouvindo = null; b.setAttribute('aria-pressed', 'false'); };
    rec.lang = 'pt-BR';
    rec.onresult = (e) => {
      if (!f.isConnected) return;
      const dito = e.results[0][0].transcript, t = entender(dito);
      f.elements.texto.value = t.texto;
      f.elements.data.value = t.data === diaLocal() && !/\bhoje\b/i.test(dito) ? '' : t.data;
      f.querySelector(`[name=prioridade][value=${t.prioridade}]`).checked = true;
      if (t.itens.length) f.elements.itens.value = t.itens.join('\n');
      torrada('Confira e toque em Salvar.');
    };
    rec.onerror = (e) => torrada(e.error === 'not-allowed' ? 'Libere o microfone para o app.' : e.error === 'network' ? 'Para falar precisa de internet.' : 'Não entendi. Tente de novo ou use o microfone do teclado.');
    rec.onend = parar;
    try { rec.start(); ouvindo = rec; b.setAttribute('aria-pressed', 'true'); torrada('Ouvindo… toque para parar.'); } catch { parar(); }
  },
  async marcarItem(b) {
    const n = Number(b.dataset.n);
    await lancar('tarefa', { tid: b.dataset.id, marca: { n, ok: !tarefa(b.dataset.id).itens[n].ok } });
  },
  async tarefaFeita(b) { await lancar('tarefa', { tid: b.dataset.id, feito: true }, 'Tarefa feita'); },
  agendarTarefa(b) {
    if (app.previa) return torrada('Na prévia a agenda não abre.');
    calendario(naAgenda(tarefa(b.dataset.id)));
  },
  mudarTarefa(b) {
    const t = tarefa(b.dataset.id);
    folha(`<h2>${esc(t.texto)}</h2>${campo('Dia (se quiser)', 'data', `type="date" value="${t.data}"`)}
      ${grupo('Importância', fichas('prioridade', PRIORIDADES, t.prioridade))}
      ${campo('Colocar mais coisas na lista', 'mais', 'maxlength="120" placeholder="Ex.: serrote, luva"')}<button class="botao">Salvar</button>
      <div class="duas">${t.data ? `<button type="button" class="botao claro" data-a="agendarTarefa" data-id="${t.tid}">Pôr na agenda</button>` : ''}<button type="button" class="botao claro" data-a="apagarTarefa" data-id="${t.tid}">Apagar</button></div>`, async (f) => {
      const d = { tid: t.tid, data: f.elements.data.value, prioridade: f.elements.prioridade.value, mais: linhas(f.elements.mais.value) };
      fechar(); await lancar('tarefa', d, 'Tarefa mudada');
    });
  },
  apagarTarefa(b) {
    const t = tarefa(b.dataset.id);
    confirmar(`Apagar ${esc(t.texto)}?`, 'Ela sai da lista.', 'Apagar', () => lancar('tarefa', { tid: t.tid, apagada: true }, 'Tarefa apagada'));
  },
};
