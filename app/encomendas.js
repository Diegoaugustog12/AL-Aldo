// Encomendas (com sinal) e mensagens prontas para o WhatsApp.
import { precoDe, emPromo } from './promo.js';
import { lerPedido } from './lerPedido.js';
import { diaLocal, somarDias, diasAte, valorItem, quantia, reais, MAQUINAS } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, simples, dataBr, prazo, fichas, grupo, campo, num, emTexto, folha, fechar, lancar, lancarVarios, precisaNumero, torrada, categoria, zap } from './comum.js';

export const abertas = () => [...app.E.encomendas.values()].filter((e) => e.situacao === 'aberta').sort((a, b) => a.data.localeCompare(b.data));
const produto = (pid) => app.E.produtos.get(pid);
export const nomeDe = (e) => app.E.clientes.get(e.cid)?.nome || 'cliente';
export const oQue = (e) => [...e.itens.map((i) => `${quantia(i.qtd, produto(i.pid)?.un || '')} ${produto(i.pid)?.nome || 'produto'}`), ...(e.obs ? [e.obs] : [])].join(', ');
export const pix = () => app.E.config.pix ? `\nPix: ${app.E.config.pix}` : '';

const resumoPedido = (e) => `${oQue(e)}\nPara: ${dataBr(e.data)}\nTotal: ${reais(e.total)}${e.sinal ? `\nSinal pago: ${reais(e.sinal)}\nFalta: ${reais(e.total - e.sinal)}` : ''}`;
const TEXTOS = {
  confirmar: (e) => `Olá, ${nomeDe(e)}! Anotei seu pedido:\n\n${resumoPedido(e)}${e.total > e.sinal ? pix() : ''}`,
  pronto: (e) => `Olá, ${nomeDe(e)}! Seu pedido está pronto:\n\n${oQue(e)}${e.total > e.sinal ? `\nFalta pagar: ${reais(e.total - e.sinal)}${pix()}` : ''}`,
};

function carta(e) {
  const n = diasAte(e.data);
  return `<div class="carta ${n <= 0 ? 'urgente' : n <= 1 ? 'aviso' : ''}"><div class="linha"><b>${esc(nomeDe(e))}</b><span>${prazo(e.data)}</span></div>
    <span>${esc(oQue(e))}</span><span class="apoio">${dataBr(e.data)} · ${reais(e.total)}${e.sinal ? ` · falta ${reais(e.total - e.sinal)}` : ''}</span>
    <button class="botao" data-a="entregar" data-id="${e.eid}">Entreguei</button>
    <div class="duas"><button class="botao claro" data-a="avisarPedido" data-id="${e.eid}" data-qual="confirmar">Confirmar no WhatsApp</button><button class="botao claro" data-a="avisarPedido" data-id="${e.eid}" data-qual="pronto">Avisar: está pronto</button></div>
    <button class="link" data-a="ir" data-tela="novaEncomenda" data-id="${e.eid}">Mudar pedido</button>
    <button class="link" data-a="cancelarEncomenda" data-id="${e.eid}">Cancelar encomenda</button></div>`;
}

export const TELAS = {
  encomendas() {
    const lista = abertas(), separar = new Map();
    for (const e of lista) for (const i of e.itens) separar.set(i.pid, (separar.get(i.pid) || 0) + i.qtd);
    return { titulo: 'Encomendas', corpo: `<button class="botao" data-a="ir" data-tela="novaEncomenda">Nova encomenda</button>
      ${separar.size ? `<div class="carta"><h2>Para separar</h2>${[...separar].map(([pid, q]) => { const p = produto(pid); return `<div class="linha"><span>${esc(p?.nome || 'produto')}</span><b class="${p && q > p.estoque ? 'negativo' : ''}">${quantia(q, p?.un || '')} · tem ${quantia(p?.estoque || 0, p?.un || '')}</b></div>`; }).join('')}</div>` : ''}
      ${lista.length ? lista.map(carta).join('') : '<p class="apoio">Nenhuma encomenda esperando.</p>'}` };
  },
  novaEncomenda({ id }) {
    const e = app.E.encomendas.get(id), antes = new Map((e?.itens || []).map((i) => [i.pid, i]));
    const soma = (e?.itens || []).reduce((s, i) => s + valorItem(i.preco, i.qtd), 0);
    const lista = [...app.E.produtos.values()].filter((p) => antes.has(p.pid) || (p.ativo !== false && p.preco > 0)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return { titulo: e ? `Pedido de ${esc(nomeDe(e))}` : 'Nova encomenda', formulario: true, corpo: `${e ? '' : '<button type="button" class="botao claro" data-a="colarPedido">Colar mensagem do WhatsApp</button>'}<form data-f="encomenda">
      ${e ? '' : `${campo('Quem pediu', 'nome', 'required maxlength="40" list="quemPede"')}<datalist id="quemPede">${[...app.E.clientes.values()].map((c) => `<option value="${esc(c.nome)}">`).join('')}</datalist>
      ${campo('WhatsApp com DDD (se for novo)', 'tel', 'type="tel" maxlength="20"')}`}
      ${lista.length ? grupo('O que pediu', `<div class="fichas">${lista.map((p) => `<label><input type="checkbox" data-abre="q_${p.pid}" ${antes.has(p.pid) ? 'checked' : ''}><span>${esc(p.nome)}</span></label>`).join('')}</div>`) : ''}
      ${lista.map((p) => `<div data-so="q_${p.pid}" ${antes.has(p.pid) ? '' : 'hidden'}>${campo(`Quanto de ${esc(p.nome)} (${p.un}) · ${reais(antes.get(p.pid)?.preco ?? precoDe(p))}`, `q_${p.pid}`, `inputmode="decimal" placeholder="0" value="${antes.has(p.pid) ? emTexto(antes.get(p.pid).qtd, 1000, 0) : ''}"`)}</div>`).join('')}
      <button type="button" class="link" data-a="ir" data-tela="produto">+ Novo produto</button>
      ${campo('Outra coisa ou observação', 'obs', `maxlength="100" placeholder="Ex.: 1 leitão limpo" value="${esc(e?.obs || '')}"`)}
      ${campo('Valor combinado (R$)', 'total', `${num} value="${e && e.total !== soma ? emTexto(e.total, 100, 2) : ''}"`, 'Vazio = soma dos produtos')}
      ${campo('Entregar no dia', 'data', `type="date" required value="${e?.data || somarDias(diaLocal(), 1)}" min="${e && e.data < diaLocal() ? e.data : diaLocal()}"`)}
      ${e ? (e.sinal ? `<p class="apoio">Sinal pago: ${reais(e.sinal)}</p>` : '') : `${campo('Sinal que já pagou (R$)', 'sinal', num)}
      ${grupo('Sinal pago em', fichas('forma', { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão' }, 'pix'))}`}
      <button class="botao">Salvar encomenda</button></form>` };
  },
};

export const FORMULARIOS = {
  async encomenda(f, { id }) {
    const e = app.E.encomendas.get(id);
    const nome = e ? '' : f.elements.nome.value.trim(); if (!e && !nome) return;
    const itens = [];
    for (const p of app.E.produtos.values()) {
      const el = f.elements[`q_${p.pid}`]; if (!el || el.closest('[data-so]').hidden || !el.value.trim()) continue; // desmarcado não entra
      const qtd = precisaNumero(f, `q_${p.pid}`, p.un === 'un' ? 'inteiro' : 'peso'); if (qtd == null) return;
      itens.push({ pid: p.pid, qtd, preco: e?.itens.find((i) => i.pid === p.pid)?.preco ?? precoDe(p) });
    }
    const obs = f.elements.obs.value.trim();
    if (!itens.length && !obs) return torrada('Escreva o que foi pedido.');
    let total = itens.reduce((s, i) => s + valorItem(i.preco, i.qtd), 0), sinal = 0;
    if (f.elements.total.value.trim()) { total = precisaNumero(f, 'total', 'dinheiro'); if (total == null) return; }
    if (!total) return torrada('Escreva o valor combinado.');
    if (e) {
      if (e.sinal > total) return torrada('O sinal está maior que o valor.');
      const data = f.elements.data.value; if (!data) return;
      if (await lancar('encomenda', { eid: e.eid, muda: { itens, obs, total, data } }, 'Pedido mudado')) app.concluir();
      return;
    }
    if (f.elements.sinal.value.trim()) { sinal = precisaNumero(f, 'sinal', 'dinheiro', 0); if (sinal == null) return; }
    if (sinal > total) return torrada('O sinal está maior que o valor.');
    const data = f.elements.data.value; if (!data) return;
    const tel = f.elements.tel.value.trim();
    let cid = [...app.E.clientes.values()].find((c) => simples(c.nome) === simples(nome))?.cid;
    const varios = [];
    if (!cid) { cid = banco.novoId(); varios.push({ tipo: 'cliente', dados: { cid, nome, tel } }); }
    else if (tel) varios.push({ tipo: 'cliente', dados: { cid, tel } });
    varios.push({ tipo: 'encomenda', dados: { eid: banco.novoId(), cid, itens, obs, total, sinal, data, forma: f.elements.forma.value } });
    if (await lancarVarios(varios, 'Encomenda anotada')) app.concluir();
  },
};

// Preenche o formulário com o que deu para entender; a pessoa confere antes de salvar.
export function preencher(texto) {
  const f = document.querySelector('form[data-f=encomenda]'); if (!f) return;
  const itens = lerPedido(texto, [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0));
  for (const [pid, q] of itens) { const campoQtd = f.elements[`q_${pid}`]; if (campoQtd) { campoQtd.value = emTexto(q, 1000, 0); campoQtd.closest('[data-so]').hidden = false; f.querySelector(`[data-abre="q_${pid}"]`).checked = true; } }
  f.elements.obs.value = texto.replace(/\s+/g, ' ').trim().slice(0, 100);
  torrada(itens.size ? 'Confira e salve.' : 'Não entendi as quantidades. Preencha os campos.');
}
export const ACOES = {
  colarPedido() {
    folha(`<h2>Mensagem do cliente</h2><p class="apoio">No WhatsApp, segure a mensagem, toque em Copiar e cole aqui.</p><label class="campo">Mensagem<textarea name="msg" rows="5" required></textarea></label><button class="botao">Ler pedido</button>`, (f) => {
      const texto = f.elements.msg.value; fechar(); preencher(texto);
    });
  },
  avisarPedido(b) {
    const e = app.E.encomendas.get(b.dataset.id);
    zap(app.E.clientes.get(e.cid)?.tel, TEXTOS[b.dataset.qual](e), `Mensagem para ${nomeDe(e)}`);
  },
  entregar(b) {
    const e = app.E.encomendas.get(b.dataset.id), falta = e.total - e.sinal;
    folha(`<h2>${esc(nomeDe(e))}: entregou?</h2><p>${esc(oQue(e))}</p>${falta ? `<span class="grande">Falta ${reais(falta)}</span>
      ${grupo('Como pagou o resto', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', ...Object.fromEntries(Object.entries(MAQUINAS).map(([k, t]) => [`cartao:${k}`, `Cartão ${t}`])), fiado: 'Fiado' }, 'pix'))}
      <div data-so="vence" hidden>${campo('Paga quando?', 'vence', `type="date" value="${somarDias(diaLocal(), 7)}" min="${diaLocal()}"`)}</div>` : '<p>Já está tudo pago.</p>'}
      <button class="botao">Entreguei</button>`, async (f) => {
      const [forma, maquina] = (f.elements.forma?.value || 'pix').split(':');
      const d = { eid: e.eid, cid: e.cid, itens: e.itens, total: e.total, sinal: e.sinal, obs: e.obs, forma, ...(maquina && { maquina }), ...(forma === 'fiado' && f.elements.vence.value && { vence: f.elements.vence.value }) };
      fechar(); await lancar('venda', d, 'Entregue e anotado');
    });
  },
  cancelarEncomenda(b) {
    const e = app.E.encomendas.get(b.dataset.id);
    const botao = (devolveu, texto) => `<button type="button" class="botao ${devolveu ? '' : 'claro'}" data-a="confirmarCancelar" data-id="${e.eid}" data-devolveu="${devolveu}">${texto}</button>`;
    folha(`<h2>Cancelar o pedido de ${esc(nomeDe(e))}?</h2>${e.sinal ? `${botao(1, `Cancelar e devolvi ${reais(e.sinal)}`)}${botao('', 'Cancelar e fiquei com o sinal')}` : botao('', 'Sim, cancelar')}`);
  },
  async confirmarCancelar(b) {
    const e = app.E.encomendas.get(b.dataset.id);
    fechar(); await lancar('encomenda', { eid: e.eid, situacao: 'cancelada', devolveu: Boolean(b.dataset.devolveu), forma: e.forma }, 'Encomenda cancelada');
  },
  ofertaZap() {
    const tem = [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0 && p.estoque > 0).sort((a, b) => categoria(a).localeCompare(categoria(b)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!tem.length) return torrada('Nada no estoque para oferecer.');
    zap('', `Hoje tem na lojinha:\n\n${tem.map((p) => `• ${p.nome}: ${emPromo(p) ? `~${reais(p.preco)}~ *${reais(precoDe(p))}*` : reais(p.preco)} / ${p.un}`).join('\n')}\n\nQuer encomendar? É só responder.`, 'Oferta do dia');
  },
  chavePix() {
    folha(`<h2>Chave Pix de vocês</h2>${campo('Chave', 'pix', `maxlength="80" value="${esc(app.E.config.pix)}"`, 'Vai junto nas cobranças. Confira letra por letra.')}<button class="botao">Salvar</button>`, async (f) => {
      const chave = f.elements.pix.value.trim();
      fechar(); await lancar('config', { pix: chave }, 'Chave Pix salva');
    });
  },
};
