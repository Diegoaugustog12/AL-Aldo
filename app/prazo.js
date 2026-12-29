import * as segurar from './segurar.js';
// Prazo do fiado, conta do cliente e fechamento do mês do sítio.
import { cartaoBonus } from './cadastro.js';
import { emAberto, pontualidade, ciclo, maisDias, diaLocal, diasAte, valorItem, quantia, reais, FORMAS } from './nucleo.js';
import { app, esc, fichas, grupo, campo, dia, dataBr, prazo, busca, achavel, nada, folha, fechar, lancar, torrada, compartilhar } from './comum.js';
import { pix, oQue } from './encomendas.js';
import * as banco from './banco.js';

const curta = (d) => dataBr(d).slice(0, 5);
const fechaDia = () => app.E.config.fechamento || 0; // 0 = último dia do mês
const nomeDe = (pid) => app.E.produtos.get(pid) || app.E.animais.get(pid);
const itensDe = (id) => (banco.lancamentos.get(id)?.dados.itens || []).map((i) => `${quantia(i.qtd, nomeDe(i.pid)?.un || 'un')} ${nomeDe(i.pid)?.nome || 'produto'}`).concat(banco.lancamentos.get(id)?.dados.obs || []).join(', ');
const abertos = (c) => emAberto(c).map((x) => ({ ...x, texto: x.tipo === 'antes' ? 'Conta anterior' : itensDe(x.id) }));
const quandoVence = (v) => v ? `vence ${curta(v)} (${prazo(v)})` : 'sem data';

export const atrasados = () => [...app.E.clientes.values()].filter((c) => emAberto(c).some((x) => x.vence && diasAte(x.vence) < 0));

// ---------- Peças que abrem ao tocar ----------
const abertas = new Set(); // continuam abertas quando a tela redesenha
document.addEventListener('toggle', (ev) => { const k = ev.target.dataset?.abre; if (k) abertas[ev.target.open ? 'add' : 'delete'](k); }, true);
export const dobra = (chave, titulo, corpo, extra = '') => `<details class="dobra" data-abre="${chave}" ${abertas.has(chave) ? 'open' : ''} ${extra}><summary>${titulo}</summary>${corpo}</details>`;
const itemAberto = (x) => `<button data-a="ver" data-id="${x.id}"><span>${esc(x.texto)}<small class="${x.vence && diasAte(x.vence) < 0 ? 'negativo' : ''}">${quandoVence(x.vence)}</small></span><span class="valor">${reais(x.resta)}</span></button>`;
function cartaoCliente({ c, lista }) {
  const v = lista.find((i) => i.vence)?.vence;
  return dobra(`c${c.cid}`, `<span data-segurar="cliente:${c.cid}">${esc(c.nome)}${v ? `<small class="${diasAte(v) < 0 ? 'negativo' : ''}">${prazo(v)}</small>` : ''}</span><b>${c.deve > 0 ? reais(c.deve) : c.deve < 0 ? `crédito ${reais(-c.deve)}` : 'em dia'}</b>`,
    `${lista.length ? `<div class="lista">${lista.map(itemAberto).join('')}</div>` : ''}<div class="duas">${c.deve > 0 ? `<button class="botao" data-a="receber" data-id="${c.cid}">Recebi</button>` : ''}<button class="botao claro" data-a="ir" data-tela="cliente" data-id="${c.cid}">Ver histórico</button></div>${c.deve > 0 ? `<div class="carta"><button class="botao zap" data-a="mandarConta" data-id="${c.cid}">Cobrar no WhatsApp</button></div>` : ''}`, achavel('fiado', c.nome));
}
// Tudo do cliente: fiado, pagamentos e compras pagas na hora. Mais recente primeiro.
function tudoDe(c) {
  const fiado = c.historico.map((h) => ({ ...h, texto: h.tipo === 'recebimento' ? 'Pagamento' : h.tipo === 'antes' ? 'Conta anterior' : itensDe(h.id), como: h.tipo === 'recebimento' ? 'pagou' : 'fiado' }));
  const naHora = app.E.vendas.filter((v) => v.dados.cid === c.cid && v.dados.forma !== 'fiado').map((v) => ({ id: v.id, quando: v.quando, tipo: 'venda', valor: v.dados.total, pagoNaHora: true, texto: itensDe(v.id), como: FORMAS[v.dados.forma] || v.dados.forma }));
  const sinais = app.E.vendas.filter((v) => v.dados.cid === c.cid && v.dados.forma === 'fiado' && v.dados.sinal).map((v) => ({ id: v.id, quando: v.quando, tipo: 'venda', valor: v.dados.sinal, pagoNaHora: true, texto: 'Sinal da encomenda', como: 'sinal' }));
  return [...fiado, ...naHora, ...sinais].sort((a, b) => b.quando.localeCompare(a.quando));
}
const nomeMes = (m) => { const t = new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const dataCheia = (q) => new Date(q).toLocaleDateString('pt-BR');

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
    if (m.sentido !== 'saiu' || m.retirada) continue;
    const chave = m.texto.trim().toLowerCase(), area = m.area === 'sitio' ? 'sitio' : 'loja', g = gastos.get(area + chave) || { titulo: m.texto, area, valor: 0 };
    g.valor += m.valor; gastos.set(area + chave, g);
  }
  const receber = [...app.E.clientes.values()].map((c) => ({ c, valor: emAberto(c).filter((x) => !x.vence || x.vence <= ate).reduce((t, x) => t + x.resta, 0) })).filter((x) => x.valor > 0);
  const pagar = [...app.E.aPagar.values()].filter((x) => !x.vence || x.vence <= ate);
  const porMotivo = new Map();
  for (const m of movs.filter((x) => x.retirada).sort((a, b) => a.quando.localeCompare(b.quando))) porMotivo.set(m.retirada, [...(porMotivo.get(m.retirada) || []), m]);
  const retiradas = [...porMotivo].map(([motivo, l]) => ({ motivo, l, total: l.reduce((t, m) => t + m.valor, 0) })).sort((a, b) => b.total - a.total);
  return { retiradas, de, ate, entrou: soma('entrou'), saiu: soma('saiu'), gastos: [...gastos.values()].sort((a, b) => b.valor - a.valor), receber, pagar };
}
const linha = (a, b, classe = '') => `<div class="linha"><span>${a}</span><b class="${classe}">${b}</b></div>`;

export const TELAS = {
  fiado() {
    const todos = [...app.E.clientes.values()].filter((c) => !c.arquivado || c.deve > 0).map((c) => ({ c, lista: abertos(c) }));
    const atrasado = (x) => x.lista.some((i) => i.vence && diasAte(i.vence) < 0);
    const proximo = (x) => x.lista.find((i) => i.vence)?.vence || '9';
    const grupos = [['Atrasados', todos.filter(atrasado)], ['A vencer', todos.filter((x) => x.c.deve > 0 && !atrasado(x))], ['Em dia', todos.filter((x) => x.c.deve <= 0)]];
    return { titulo: 'Clientes e fiado', corpo: `
      <button class="botao" data-a="novoCliente">+ Cadastrar cliente</button>
      <div class="carta"><span class="apoio">Total a receber</span><span class="grande">${reais(todos.reduce((s, x) => s + Math.max(0, x.c.deve), 0))}</span></div>
      ${todos.length ? busca('fiado', 'Procurar cliente') + grupos.filter(([, l]) => l.length).map(([nome, l]) => `<section data-grupo><h2 class="titulo-grupo">${nome} (${l.length})</h2>${l.sort((a, b) => proximo(a).localeCompare(proximo(b)) || a.c.nome.localeCompare(b.c.nome, 'pt-BR')).map(cartaoCliente).join('')}</section>`).join('') + nada('fiado')
        : '<p class="apoio">Nenhum cliente ainda.</p>'}
      ${segurar.arquivados('cliente', [...app.E.clientes.values()].filter((c) => c.arquivado && c.deve <= 0))}
      <button class="link" data-a="chavePix">${app.E.config.pix ? `Chave Pix: ${esc(app.E.config.pix)} · mudar` : 'Pôr a chave Pix nas cobranças'}</button>` };
  },
  cliente({ id }) {
    const c = app.E.clientes.get(id), lista = abertos(c), p = pontualidade(c), linhas = tudoDe(c);
    const soma = (l, f) => l.filter(f).reduce((s, x) => s + x.valor, 0), compra = (x) => x.tipo !== 'recebimento';
    const meses = new Map();
    for (const x of linhas) { const k = diaLocal(new Date(x.quando)).slice(0, 7); meses.set(k, [...(meses.get(k) || []), x]); }
    return { titulo: esc(c.nome), corpo: `
      <div class="carta"><span class="apoio">${c.deve < 0 ? 'Tem de crédito' : 'Deve'}</span><span class="grande">${reais(Math.abs(c.deve))}</span>
        ${linhas.length ? linha('Cliente desde', dataCheia(linhas[linhas.length - 1].quando)) : ''}
        ${linha('Já comprou', reais(soma(linhas, compra)))}
        ${linha('Já pagou', reais(soma(linhas, (x) => x.tipo === 'recebimento' || x.pagoNaHora)), 'barato')}
        ${p.emDia + p.atrasou ? linha('Pagou no prazo', `${p.emDia} de ${p.emDia + p.atrasou}`, p.atrasou > p.emDia ? 'negativo' : '') : ''}</div>
      ${lista.length ? `<div class="lista">${lista.map(itemAberto).join('')}</div>` : ''}
      ${cartaoBonus(id)}
      <button class="botao" data-a="receber" data-id="${id}">Recebi um pagamento</button>
      <div class="duas"><button class="botao claro" data-a="mandarConta" data-id="${id}">Mandar a conta</button><button class="botao claro" data-a="mudarCliente" data-id="${id}">Mudar dados</button></div>
      ${!c.deve && !linhas.length && banco.admin() ? `<button class="link perigo" data-a="excluirCliente" data-id="${id}">Excluir cliente</button>` : ''}
      ${meses.size ? '<h2 class="titulo-grupo">Histórico</h2>' : ''}${[...meses].map(([mes, l]) => dobra(`m${id}${mes}`, `<span>${nomeMes(mes)}<small>pagou ${reais(soma(l, (x) => x.tipo === 'recebimento' || x.pagoNaHora))}</small></span><b>${reais(soma(l, compra))}</b>`,
        `<div class="lista">${l.map((x) => `<button data-a="ver" data-id="${x.id}"><span>${esc(x.texto)}<small>${dia(x.quando)} · ${x.como}</small></span><span class="valor ${x.tipo === 'recebimento' ? 'barato' : ''}">${reais(x.valor)}</span></button>`).join('')}</div>`)).join('')}` };
  },
  fechamento() {
    const x = contas(), aReceber = x.receber.reduce((s, r) => s + r.valor, 0), aPagar = x.pagar.reduce((s, r) => s + r.valor, 0), sobrou = x.entrou - x.saiu;
    return { titulo: 'Fechamento do mês', corpo: `
      ${fichas('qualFecho', { este: 'Este', anterior: 'Anterior' }, anterior ? 'anterior' : 'este')}
      <div class="carta"><span class="apoio">${curta(x.de)} a ${curta(x.ate)}</span><span class="grande ${sobrou < 0 ? 'negativo' : ''}">${reais(sobrou)}</span>
        ${linha('Entrou', reais(x.entrou), 'barato')}${linha('Saiu', reais(x.saiu), 'negativo')}</div>
      ${[['sitio', 'Despesas do sítio'], ['loja', 'Despesas da loja']].map(([area, nome]) => { const l = x.gastos.filter((g) => g.area === area); return l.length ? dobra(`g${area}`, `<span>${nome}</span><b>${reais(l.reduce((s, g) => s + g.valor, 0))}</b>`, `<div class="carta">${l.map((g) => linha(esc(g.titulo), reais(g.valor))).join('')}</div>`) : ''; }).join('')}
      ${x.retiradas.length ? dobra('retiradas', `<span>Retiradas pessoais</span><b>${reais(x.retiradas.reduce((s, g) => s + g.total, 0))}</b>`, x.retiradas.map((g) => `<div class="carta">${linha(`<b>${esc(g.motivo)}</b>`, reais(g.total))}</div><div class="lista">${g.l.map((m) => `<button data-a="ver" data-id="${m.id}"><span>${curta(diaLocal(new Date(m.quando)))}${m.obs ? ` · ${esc(m.obs)}` : ''}</span><span class="valor">${reais(m.valor)}</span></button>`).join('')}</div>`).join('')) : ''}
      ${anterior ? '' : `${x.receber.length ? dobra('receber', `<span>Receber até ${curta(x.ate)}</span><b>${reais(aReceber)}</b>`, `<div class="carta">${x.receber.map((r) => linha(esc(r.c.nome), reais(r.valor))).join('')}</div>`) : ''}<div class="carta">${linha('Pagar', reais(aPagar))}${linha('Fecha com', reais(sobrou + aReceber - aPagar), sobrou + aReceber - aPagar < 0 ? 'negativo' : '')}</div>`}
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
    compartilhar(`FECHAMENTO ${curta(x.de)} a ${curta(x.ate)}\n\nEntrou ${reais(x.entrou)}\nSaiu ${reais(x.saiu)}\nSobrou ${reais(x.entrou - x.saiu)}${x.gastos.length ? `\n\nDespesas:\n${x.gastos.map((g) => `${g.titulo}: ${reais(g.valor)}`).join('\n')}` : ''}${x.retiradas.length ? `\n\nRetiradas pessoais: ${reais(x.retiradas.reduce((s, g) => s + g.total, 0))}\n${x.retiradas.map((g) => `${g.motivo}: ${reais(g.total)}\n${g.l.map((m) => `  ${curta(diaLocal(new Date(m.quando)))} ${reais(m.valor)}${m.obs ? ` ${m.obs}` : ''}`).join('\n')}`).join('\n')}` : ''}`);
  },
};
export const escolherFecho = (v) => { anterior = v === 'anterior'; };

export function mandarContaTexto(c) {
  const lista = abertos(c);
  return `Olá, ${c.nome}! Sua conta na lojinha:\n\n${lista.map((x) => `${reais(x.resta)} - ${x.texto}\n   levou ${dia(x.quando)}, ${x.vence ? `pagar ${curta(x.vence)}` : 'sem data'}`).join('\n')}\n\nTotal: ${c.deve < 0 ? `crédito de ${reais(-c.deve)}` : reais(c.deve)}${c.deve > 0 ? pix() : ''}\n\nSem valor fiscal`;
}
