// Tarefas do sítio: agenda por dia, prioridade e o que precisa ter em mãos.
import { diaLocal, somarDias, diasAte } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, dataBr, prazo, fichas, grupo, campo, folha, fechar, confirmar, lancar, torrada } from './comum.js';
import { entender } from './fala.js';
import { abas, calendario, perguntarCalendario } from './sitio.js';

export const PRIORIDADES = { alta: 'Urgente', media: 'Importante', baixa: 'Quando der' };
const PESO = { alta: 0, media: 1, baixa: 2 };
const MODELOS = {
  rocar: ['Roçar', 'Roçadeira\nGasolina\nÓleo 2 tempos\nFio ou lâmina\nÓculos de proteção'],
  cerca: ['Arrumar a cerca', 'Arame\nPrego ou grampo\nMartelo\nAlicate\nMourão'],
};

export const abertas = () => [...app.E.tarefas.values()].filter((t) => !t.feito && !t.apagada)
  .sort((a, b) => a.data.localeCompare(b.data) || PESO[a.prioridade] - PESO[b.prioridade]);
export const falta = (t) => t.itens.filter((i) => !i.ok).map((i) => i.nome);
const tarefa = (tid) => app.E.tarefas.get(tid);
const naAgenda = (t) => ({ rid: t.tid, data: t.data, texto: t.texto, nota: t.itens.map((i) => i.nome).join(', ') });
const linhas = (texto) => texto.split(/[\n,;]+/).map((s) => s.trim().slice(0, 40)).filter(Boolean);

function carta(t) {
  const cor = diasAte(t.data) < 0 || t.prioridade === 'alta' ? 'urgente' : t.prioridade === 'media' ? 'aviso' : '';
  return `<div class="carta ${cor}"><div class="linha"><b>${esc(t.texto)}</b><span>${prazo(t.data)}</span></div>
    <span class="apoio">${dataBr(t.data)} · ${PRIORIDADES[t.prioridade]}</span>
    ${t.itens.length ? `<div class="marcar">${t.itens.map((i, n) => `<button data-a="marcarItem" data-id="${t.tid}" data-n="${n}" aria-pressed="${i.ok}">${i.ok ? '☑' : '☐'} ${esc(i.nome)}</button>`).join('')}</div>
    <span class="apoio">${falta(t).length ? `Falta: ${esc(falta(t).join(', '))}` : 'Tudo separado'}</span>` : ''}
    <button class="botao" data-a="tarefaFeita" data-id="${t.tid}">Feito</button>
    <div class="tres"><button class="botao claro" data-a="agendarTarefa" data-id="${t.tid}">Agenda</button><button class="botao claro" data-a="mudarTarefa" data-id="${t.tid}">Mudar</button><button class="botao claro" data-a="apagarTarefa" data-id="${t.tid}">Apagar</button></div></div>`;
}

const QUANDO = [['Atrasadas', (n) => n < 0], ['Hoje', (n) => n === 0], ['Amanhã', (n) => n === 1], ['Nos próximos 7 dias', (n) => n > 1 && n <= 7], ['Mais para frente', (n) => n > 7]];
const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
let ouvindo = null;
const nova = (modelo, texto) => `<button class="botao claro" data-a="ir" data-tela="novaTarefa" data-id="${modelo}">${texto}</button>`;

export const TELAS = {
  tarefas() {
    const lista = abertas();
    return { titulo: 'Tarefas', corpo: `${abas('tarefas', { areaSitio: 'Sítio', tarefas: 'Tarefas' })}
      <button class="botao" data-a="ir" data-tela="novaTarefa">Nova tarefa (falar ou escrever)</button>
      <div class="duas">${nova('rocar', 'Roçar')}${nova('cerca', 'Arrumar cerca')}</div>
      ${QUANDO.map(([titulo, serve]) => { const l = lista.filter((t) => serve(diasAte(t.data))); return l.length ? `<h2 class="titulo-grupo">${titulo}</h2>${l.map(carta).join('')}` : ''; }).join('')
        || '<p class="apoio">Nenhuma tarefa esperando.</p>'}` };
  },
  novaTarefa({ id }) {
    const [texto, itens] = MODELOS[id] || ['', ''];
    return { titulo: 'Nova tarefa', formulario: true, corpo: `<form data-f="tarefa">
      ${Ouvido ? '<button type="button" class="botao" data-a="falarTarefa">🎤 Falar a tarefa</button><p class="apoio">Ex.: “arrumar a cerca amanhã, urgente, preciso de prego e martelo”</p>' : '<p class="apoio">Para falar, toque no campo e depois no microfone do teclado.</p>'}
      ${campo('O que fazer', 'texto', `required maxlength="60" value="${esc(texto)}" placeholder="Ex.: limpar o chiqueiro"`)}
      ${campo('Em que dia', 'data', `type="date" required value="${diaLocal()}" min="${diaLocal()}"`)}
      ${grupo('Prioridade', fichas('prioridade', PRIORIDADES, 'media'))}
      <label class="campo">Ferramentas e materiais<small>Um em cada linha</small><textarea name="itens" rows="6" placeholder="Martelo&#10;Prego">${esc(itens)}</textarea></label>
      <button class="botao">Salvar</button></form>` };
  },
};

export const FORMULARIOS = {
  async tarefa(f) {
    const texto = f.elements.texto.value.trim(), data = f.elements.data.value;
    if (!texto || !data) return;
    const d = { tid: banco.novoId(), texto, data, prioridade: f.elements.prioridade.value, itens: linhas(f.elements.itens.value) };
    if (await lancar('tarefa', d, 'Tarefa anotada')) app.concluir(() => perguntarCalendario(naAgenda(d)));
  },
};

export const ACOES = {
  falarTarefa(b) {
    if (ouvindo) return ouvindo.stop();
    const f = b.form, rec = new Ouvido(), parar = () => { ouvindo = null; b.textContent = '🎤 Falar a tarefa'; };
    rec.lang = 'pt-BR';
    rec.onresult = (e) => {
      if (!f.isConnected) return;
      const t = entender(e.results[0][0].transcript);
      f.elements.texto.value = t.texto;
      f.elements.data.value = t.data;
      f.querySelector(`[name=prioridade][value=${t.prioridade}]`).checked = true;
      if (t.itens.length) f.elements.itens.value = t.itens.join('\n');
      torrada('Confira e toque em Salvar.');
    };
    rec.onerror = (e) => torrada(e.error === 'not-allowed' ? 'Libere o microfone para o app.' : e.error === 'network' ? 'Para falar precisa de internet.' : 'Não entendi. Tente de novo ou use o microfone do teclado.');
    rec.onend = parar;
    try { rec.start(); ouvindo = rec; b.textContent = 'Ouvindo… toque para parar'; } catch { parar(); }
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
    folha(`<h2>${esc(t.texto)}</h2>${campo('Em que dia', 'data', `type="date" required value="${t.data}"`)}
      ${grupo('Prioridade', fichas('prioridade', PRIORIDADES, t.prioridade))}
      ${campo('Colocar mais coisas na lista', 'mais', 'maxlength="120" placeholder="Ex.: serrote, luva"')}<button class="botao">Salvar</button>`, async (f) => {
      const d = { tid: t.tid, data: f.elements.data.value || t.data, prioridade: f.elements.prioridade.value, mais: linhas(f.elements.mais.value) };
      fechar(); await lancar('tarefa', d, 'Tarefa mudada');
    });
  },
  apagarTarefa(b) {
    const t = tarefa(b.dataset.id);
    confirmar(`Apagar ${esc(t.texto)}?`, 'Ela sai da lista.', 'Apagar', () => lancar('tarefa', { tid: t.tid, apagada: true }, 'Tarefa apagada'));
  },
};
