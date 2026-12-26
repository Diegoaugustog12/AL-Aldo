// Prazo do fiado, conta do cliente e fechamento do mês do sítio.
import { emAberto, ciclo, maisDias, diaLocal, diasAte, valorItem, quantia, reais } from './nucleo.js';
import { app, esc, fichas, grupo, campo, dia, dataBr, prazo, folha, fechar, lancar, torrada, compartilhar } from './comum.js';
import * as banco from './banco.js';

const curta = (d) => dataBr(d).slice(0, 5);
const fechaDia = () => app.E.config.fechamento || 0; // 0 = último dia do mês
const nomeDe = (pid) => app.E.produtos.get(pid) || app.E.animais.get(pid);
const itensDe = (id) => (banco.lancamentos.get(id)?.dados.itens || []).map((i) => `${quantia(i.qtd, nomeDe(i.pid)?.un || 'un')} ${nomeDe(i.pid)?.nome || 'produto'}`).join(', ');
const abertos = (c) => emAberto(c).map((x) => ({ ...x, texto: x.tipo === 'antes' ? 'Conta anterior' : itensDe(x.id) }));
const quandoVence = (v) => v ? `vence ${curta(v)} (${prazo(v)})` : 'sem data';

export function situacaoFiado(c) {
  if (c.deve <= 0) return c.deve < 0 ? `crédito ${reais(-c.deve)}` : 'em dia';
  const v = emAberto(c).find((x) => x.vence)?.vence;
  return `${reais(c.deve)}${v ? `<small class="${diasAte(v) < 0 ? 'negativo' : ''}">${diasAte(v) < 0 ? 'atrasado' : curta(v)}</small>` : ''}`;
}
export const atrasados = () => [...app.E.clientes.values()].filter((c) => emAberto(c).some((x) => x.vence && diasAte(x.vence) < 0));

// ---------- Escolher a data na hora do fiado ----------
function dia5() {
  const [a, m, d] = diaLocal().split('-').map(Number);
  const x = d < 5 ? [a, m] : m === 12 ? [a + 1, 1] : [a, m + 1];
  return `${x[0]}-${String(x[1]).padStart(2, '0')}-05`;
}
const opcoes = () => [[maisDias(diaLocal(), 7), '7 dias'], [dia5(), 'Dia 5'], [maisDias(diaLocal(), 30), '30 dias'], [ciclo(fechaDia())[1], 'Fechamento']];

// linhas: itens do carrinho. aoConfirmar recebe [{ vence, itens, total }], um por data.
export function pedirPrazo(cliente, linhas, aoConfirmar) {
  const total = linhas.reduce((s, i) => s + valorItem(i.preco, i.qtd), 0), padrao = ciclo(fechaDia())[1];
  // Unidades viram uma linha cada, para poder dar uma data a cada queijo.
  const partes = linhas.flatMap((i) => (nomeDe(i.pid)?.un !== 'kg' && i.qtd % 1000 === 0 && i.qtd > 1000 && i.qtd <= 12000
    ? Array.from({ length: i.qtd / 1000 }, () => ({ ...i, qtd: 1000 })) : [i]));
  const botoes = opcoes().map(([d, t]) => `<button type="button" class="botao claro" data-data="${d}">${t}<small>${curta(d)}</small></button>`).join('');
  const tela = (separado) => {
    folha(`<h2>${esc(cliente.nome)} paga quando?</h2><p>${reais(total)} · fica devendo ${reais(cliente.deve + total)}</p>
      ${separado ? partes.map((i, n) => campo(`${quantia(i.qtd, nomeDe(i.pid)?.un || 'un')} ${esc(nomeDe(i.pid)?.nome)} · ${reais(valorItem(i.preco, i.qtd))}`, `d${n}`, `type="date" required value="${padrao}" min="${diaLocal()}"`)).join('')
        : `<div class="prazos">${botoes}</div>${campo('Data', 'vence', `type="date" required value="${padrao}" min="${diaLocal()}"`)}`}
      <button class="botao">Confirmar fiado</button>${!separado && partes.length > 1 ? '<button type="button" class="link" id="separar">Datas diferentes para cada item</button>' : ''}`, (f) => {
      const porData = new Map();
      (separado ? partes : linhas).forEach((i, n) => {
        const vence = f.elements[separado ? `d${n}` : 'vence'].value || padrao;
        const g = porData.get(vence) || porData.set(vence, []).get(vence), igual = g.find((x) => x.pid === i.pid && x.preco === i.preco);
        if (igual) igual.qtd += i.qtd; else g.push({ ...i });
      });
      aoConfirmar([...porData].map(([vence, itens]) => ({ vence, itens, total: itens.reduce((s, i) => s + valorItem(i.preco, i.qtd), 0) })));
    });
    const f = document.querySelector('#folha');
    f.querySelector('#separar')?.addEventListener('click', () => tela(true));
    for (const b of f.querySelectorAll('[data-data]')) b.addEventListener('click', () => { f.querySelector('[name=vence]').value = b.dataset.data; for (const o of f.querySelectorAll('[data-data]')) o.classList.toggle('claro', o !== b); });
  };
  tela(false);
}

// ---------- Fechamento do mês ----------
let anterior = false;
function contas() {
  let [de, ate] = ciclo(fechaDia());
  if (anterior) [de, ate] = ciclo(fechaDia(), maisDias(de, -1));
  const dentro = (q) => { const d = diaLocal(new Date(q)); return d >= de && d <= ate; };
  const movs = app.E.dinheiro.filter((m) => dentro(m.quando));
  const soma = (s) => movs.filter((m) => m.sentido === s).reduce((t, m) => t + m.valor, 0);
  const gastos = new Map();
  for (const m of movs) {
    if (m.sentido !== 'saiu') continue;
    const chave = m.texto.trim().toLowerCase(), g = gastos.get(chave) || { titulo: m.texto, valor: 0 };
    g.valor += m.valor; gastos.set(chave, g);
  }
  const receber = [...app.E.clientes.values()].map((c) => ({ c, valor: emAberto(c).filter((x) => !x.vence || x.vence <= ate).reduce((t, x) => t + x.resta, 0) })).filter((x) => x.valor > 0);
  const pagar = [...app.E.aPagar.values()].filter((x) => !x.vence || x.vence <= ate);
  return { de, ate, entrou: soma('entrou'), saiu: soma('saiu'), gastos: [...gastos.values()].sort((a, b) => b.valor - a.valor), receber, pagar };
}
const linha = (a, b, classe = '') => `<div class="linha"><span>${a}</span><b class="${classe}">${b}</b></div>`;

export const TELAS = {
  cliente({ id }) {
    const c = app.E.clientes.get(id), lista = abertos(c);
    return { titulo: esc(c.nome), corpo: `
      <div class="carta"><span class="apoio">${c.deve < 0 ? 'Tem de crédito' : 'Deve'}</span><span class="grande">${reais(Math.abs(c.deve))}</span></div>
      ${lista.length ? `<div class="lista">${lista.map((x) => `<button data-a="ver" data-id="${x.id}"><span>${esc(x.texto)}<small>levou ${dia(x.quando)} · <b class="${x.vence && diasAte(x.vence) < 0 ? 'negativo' : ''}">${quandoVence(x.vence)}</b></small></span><span class="valor">${reais(x.resta)}</span></button>`).join('')}</div>` : ''}
      <button class="botao" data-a="receber" data-id="${id}">Recebi um pagamento</button>
      <div class="duas"><button class="botao claro" data-a="mandarConta" data-id="${id}">Mandar a conta</button><button class="botao claro" data-a="mudarCliente" data-id="${id}">Mudar dados</button></div>
      ${c.historico.length ? `<details><summary>Histórico</summary><div class="lista">${[...c.historico].reverse().map((h) => `<button data-a="ver" data-id="${h.id}"><span>${{ venda: 'Levou', antes: 'Já devia', recebimento: 'Pagou' }[h.tipo]}<small>${dia(h.quando)}</small></span><span class="valor">${h.tipo === 'recebimento' ? '− ' : ''}${reais(h.valor)}</span></button>`).join('')}</div></details>` : ''}` };
  },
  fechamento() {
    const x = contas(), aReceber = x.receber.reduce((s, r) => s + r.valor, 0), aPagar = x.pagar.reduce((s, r) => s + r.valor, 0), sobrou = x.entrou - x.saiu;
    return { titulo: 'Fechamento do mês', corpo: `
      ${fichas('qualFecho', { este: 'Este', anterior: 'Anterior' }, anterior ? 'anterior' : 'este')}
      <div class="carta"><span class="apoio">${curta(x.de)} a ${curta(x.ate)}</span><span class="grande ${sobrou < 0 ? 'negativo' : ''}">${reais(sobrou)}</span>
        ${linha('Entrou', reais(x.entrou), 'barato')}${linha('Saiu', reais(x.saiu), 'negativo')}</div>
      ${x.gastos.length ? `<div class="carta"><h2>Despesas</h2>${x.gastos.map((g) => linha(esc(g.titulo), reais(g.valor))).join('')}</div>` : ''}
      ${anterior ? '' : `<div class="carta"><h2>Falta até ${curta(x.ate)}</h2>${linha('Receber de fiado', reais(aReceber))}${x.receber.map((r) => `<div class="linha apoio"><span>${esc(r.c.nome)}</span><span>${reais(r.valor)}</span></div>`).join('')}${linha('Pagar', reais(aPagar))}${linha('Fecha com', reais(sobrou + aReceber - aPagar), sobrou + aReceber - aPagar < 0 ? 'negativo' : '')}</div>`}
      <button class="botao claro" data-a="diaFechamento">Fecha ${fechaDia() ? `todo dia ${fechaDia()}` : 'no fim do mês'} · mudar</button>
      <button class="botao" data-a="mandarFechamento">Mandar fechamento</button>` };
  },
};

export const ACOES = {
  diaFechamento() {
    folha(`<h2>Que dia o mês fecha?</h2>${campo('Dia (1 a 28)', 'dia', `inputmode="numeric" value="${fechaDia() || ''}"`, 'Vazio = último dia do mês')}<button class="botao">Salvar</button>`, async (f) => {
      const t = f.elements.dia.value.trim(), n = t ? Number(t) : 0;
      if (t && !(Number.isInteger(n) && n >= 1 && n <= 28)) return torrada('Escreva de 1 a 28.');
      fechar(); await lancar('config', { fechamento: n }, 'Fechamento salvo');
    });
  },
  mandarFechamento() {
    const x = contas();
    compartilhar(`FECHAMENTO ${curta(x.de)} a ${curta(x.ate)}\n\nEntrou ${reais(x.entrou)}\nSaiu ${reais(x.saiu)}\nSobrou ${reais(x.entrou - x.saiu)}${x.gastos.length ? `\n\nDespesas:\n${x.gastos.map((g) => `${g.titulo}: ${reais(g.valor)}`).join('\n')}` : ''}`);
  },
};
export const escolherFecho = (v) => { anterior = v === 'anterior'; };

export function mandarContaTexto(c) {
  const lista = abertos(c);
  return `Olá, ${c.nome}! Sua conta na lojinha:\n\n${lista.map((x) => `${reais(x.resta)} - ${x.texto}\n   levou ${dia(x.quando)}, ${x.vence ? `pagar ${curta(x.vence)}` : 'sem data'}`).join('\n')}\n\nTotal: ${c.deve < 0 ? `crédito de ${reais(-c.deve)}` : reais(c.deve)}\n\nSem valor fiscal`;
}
