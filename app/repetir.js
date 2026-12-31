// Tarefa que se repete: a cada N dias, em dias da semana ou todo mês, com um ou mais horários.
import { diaLocal, somarDias } from './nucleo.js';
import { esc, campo, grupo, fichas, torrada, dataBr } from './comum.js';
import { marcas, marcadas } from './equipe.js';

const SEMANA = [['1', 'Seg'], ['2', 'Ter'], ['3', 'Qua'], ['4', 'Qui'], ['5', 'Sex'], ['6', 'Sáb'], ['0', 'Dom']];
const diaDaSemana = (data) => new Date(`${data}T12:00`).getDay();
const campoHora = (v = '') => `<label class="campo">Horário<input type="time" name="hora" value="${esc(v)}"></label>`;

export function camposRepetir(t) {
  const r = t?.rep, horas = t?.horas?.length ? t.horas : [t?.hora || ''];
  return `<div class="horarios">${horas.map(campoHora).join('')}</div><button type="button" class="botao claro" data-a="outroHorario">+ Outro horário</button>
    ${grupo('Repetir', fichas('rep', { '': 'Não', dia: 'Todo dia', dias: 'A cada X dias', semana: 'Na semana', mes: 'Todo mês' }, r ? (r.tipo === 'dias' && r.n === 1 ? 'dia' : r.tipo) : ''))}
    <div data-rep="dias" ${r?.tipo === 'dias' && r.n > 1 ? '' : 'hidden'}>${campo('A cada quantos dias', 'repDias', `inputmode="numeric" value="${r?.n > 1 ? r.n : 3}"`)}</div>
    <div data-rep="periodo" ${r ? '' : 'hidden'}>${grupo('Durante quanto tempo', fichas('periodo', { '': 'Sempre', 7: '1 semana', 30: '1 mês', 90: '3 meses', ate: 'Até um dia' }, r?.ate ? 'ate' : ''))}
      <div data-ate ${r?.ate ? '' : 'hidden'}>${campo('Até que dia', 'repAte', `type="date" min="${diaLocal()}" value="${r?.ate || ''}"`)}</div></div>
    <div data-rep="semana" ${r?.tipo === 'semana' ? '' : 'hidden'}>${grupo('Em quais dias', marcas('semana', SEMANA, r?.dias?.map(String)))}</div>`;
}
export const outroHorario = (b) => b.form.querySelector('.horarios').insertAdjacentHTML('beforeend', campoHora());
export const mostrarRepetir = (c) => c.form.querySelectorAll('[data-rep]').forEach((d) => { d.hidden = d.dataset.rep === 'periodo' ? !c.value : d.dataset.rep !== c.value; });
// O "Até um dia" só pede a data quando escolhido.
globalThis.document?.addEventListener('change', (ev) => { if (ev.target.name === 'periodo') ev.target.form.querySelector('[data-ate]').hidden = ev.target.value !== 'ate'; });

const depois = (rep, data) => {
  if (rep.tipo === 'dias') return somarDias(data, rep.n);
  if (rep.tipo === 'semana') { let d = somarDias(data, 1); while (!rep.dias.includes(diaDaSemana(d))) d = somarDias(d, 1); return d; }
  const [a, m] = data.split('-').map(Number); // todo mês, no mesmo dia (ou no último, se o mês for curto)
  return diaLocal(new Date(a, m, Math.min(rep.dia, new Date(a, m + 1, 0).getDate())));
};

// Devolve { rep, horas, hora, data } do formulário, ou null se faltar alguma coisa.
export function lerRepetir(f) {
  const horas = [...new Set([...f.querySelectorAll('[name=hora]')].map((i) => i.value).filter(Boolean))].sort();
  const tipo = f.elements.rep.value;
  let data = f.elements.data.value, rep = null;
  if ((tipo || horas.length) && !data) data = diaLocal();
  if (tipo === 'dia') rep = { tipo: 'dias', n: 1 };
  if (tipo === 'dias') {
    const n = Number(f.elements.repDias.value);
    if (!(Number.isInteger(n) && n >= 1 && n <= 365)) return void torrada('A cada quantos dias? De 1 a 365.') ?? null;
    rep = { tipo: 'dias', n };
  }
  if (tipo === 'semana') {
    const dias = marcadas(f, 'semana').map(Number);
    if (!dias.length) return void torrada('Marque os dias da semana.') ?? null;
    rep = { tipo: 'semana', dias };
    while (!dias.includes(diaDaSemana(data))) data = somarDias(data, 1);
  }
  if (tipo === 'mes') rep = { tipo: 'mes', dia: Number(data.slice(8)) };
  const periodo = rep && f.elements.periodo.value;
  if (periodo === 'ate') {
    if (!f.elements.repAte.value || f.elements.repAte.value < data) return void torrada('Escolha até que dia repetir.') ?? null;
    rep.ate = f.elements.repAte.value;
  } else if (periodo) rep.ate = somarDias(data, Number(periodo) - 1);
  return { rep, horas, hora: horas[0] || '', data };
}

// Ao marcar "feito": o próximo horário do mesmo dia, ou a próxima data que ainda não passou.
export function proxima(t) {
  const hoje = diaLocal(), i = (t.horas || []).indexOf(t.hora);
  if (i >= 0 && i < t.horas.length - 1 && t.data >= hoje) return { data: t.data, hora: t.horas[i + 1] };
  let data = depois(t.rep, t.data);
  while (data < hoje) data = depois(t.rep, data);
  return { data, hora: t.horas?.[0] || '' };
}

export function resumo(t) {
  const r = t.rep, horas = t.horas?.length > 1 ? ` (${t.horas.join(' e ')})` : '';
  if (!r) return '';
  const nome = r.tipo === 'semana' ? `toda ${SEMANA.filter(([k]) => r.dias.includes(Number(k))).map(([, n]) => n.toLowerCase()).join(', ')}`
    : r.tipo === 'mes' ? `todo dia ${r.dia} do mês` : r.n === 1 ? 'todo dia' : `a cada ${r.n} dias`;
  return `${nome}${horas}${r.ate ? ` até ${dataBr(r.ate)}` : ''}`;
}

export const regraAgenda = (r) => r && (r.tipo === 'dias' ? `FREQ=DAILY;INTERVAL=${r.n}`
  : r.tipo === 'semana' ? `FREQ=WEEKLY;BYDAY=${r.dias.map((d) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',')}`
    : `FREQ=MONTHLY;BYMONTHDAY=${r.dia > 28 ? -1 : r.dia}`) + (r.ate ? `;UNTIL=${r.ate.replaceAll('-', '')}T235959` : '');
