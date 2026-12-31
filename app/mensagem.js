// Mensagem do cliente: o app entende, sugere a resposta e anota. Quem envia é sempre a pessoa.
// Os preços vêm do cadastro, nunca de palpite. Com a API do WhatsApp, o texto chega sozinho aqui.
import { lerPedido, lerPrazo, assunto, citados } from './lerPedido.js';
import { precoDe } from './promo.js';
import { diaLocal, somarDias, valorItem, quantia, reais } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, simples, campo, emTexto, lancarVarios, precisaNumero, torrada, zap, dataBr } from './comum.js';
import { pix } from './encomendas.js';

let recebido = '';
export const receber = (texto) => { recebido = texto; app.ir('mensagem'); };
const aVenda = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const cliente = (nome) => [...app.E.clientes.values()].find((c) => simples(c.nome) === simples(nome.trim()));
const primeiro = (nome) => nome.trim().split(' ')[0];

function lerForm(f) {
  const itens = [];
  for (const p of aVenda()) {
    const el = f.elements[`m_${p.pid}`]; if (!el?.value.trim()) continue;
    const qtd = app.ler(el.value, p.un === 'un' ? 'inteiro' : 'peso');
    if (qtd > 0) itens.push({ pid: p.pid, qtd, preco: precoDe(p), depois: f.elements[`d_${p.pid}`].checked });
  }
  return itens;
}
function resposta(f) {
  const nome = f.elements.nome.value, ola = `Oi${nome.trim() ? `, ${primeiro(nome)}` : ''}!`, tipo = f.dataset.tipo;
  if (tipo === 'divida') {
    const c = cliente(nome);
    return !c ? '' : c.deve > 0 ? `${ola} Sua conta está em ${reais(c.deve)}.${pix()}` : `${ola} Sua conta está em dia, não falta nada.`;
  }
  if (tipo === 'preco') {
    const ditos = citados(f.elements.msg.value, aVenda());
    return `${ola}\n${(ditos.length ? ditos : aVenda()).map((p) => `• ${p.nome}: ${reais(precoDe(p))} / ${p.un}`).join('\n')}`;
  }
  const itens = lerForm(f); if (!itens.length) return '';
  const soma = (l) => l.reduce((s, i) => s + valorItem(i.preco, i.qtd), 0);
  const depois = itens.filter((i) => i.depois), dias = Number(f.elements.dias.value) || 0, data = f.elements.data.value;
  const linhas = itens.map((i) => { const p = app.E.produtos.get(i.pid); return `• ${quantia(i.qtd, p.un)} ${p.nome}: ${reais(valorItem(i.preco, i.qtd))}`; }).join('\n');
  const conta = depois.length ? `Pagar na entrega: ${reais(soma(itens) - soma(depois))}\nPagar ${dias ? `em ${dias} dias` : 'depois'}: ${reais(soma(depois))}` : `Total: ${reais(soma(itens))}`;
  return `${ola} Anotei seu pedido:\n\n${linhas}\n\n${conta}\nEntrego ${data === diaLocal() ? 'hoje' : `dia ${dataBr(data)}`}.${soma(itens) > soma(depois) ? pix() : ''}`;
}
// A resposta acompanha os campos até a pessoa escrever por cima.
function refazer(f) { if (!f.dataset.minha) f.elements.resposta.value = resposta(f); }
function entender(f) {
  const texto = f.elements.msg.value, itens = lerPedido(texto, aVenda()), prazo = lerPrazo(texto, aVenda());
  const tipo = assunto(texto, itens.size > 0 || citados(texto, aVenda()).length > 0);
  f.dataset.tipo = tipo; delete f.dataset.minha;
  const conhecido = [...app.E.clientes.values()].find((c) => ` ${simples(texto)} `.includes(` ${simples(c.nome)} `));
  if (conhecido && !f.elements.nome.value) f.elements.nome.value = conhecido.nome;
  // Pedido vindo do link já traz o nome.
  const assinado = texto.match(/^Nome: *(.{1,40})$/m)?.[1].trim();
  if (assinado && !f.elements.nome.value) f.elements.nome.value = assinado;
  for (const p of aVenda()) {
    f.elements[`m_${p.pid}`].value = itens.has(p.pid) ? emTexto(itens.get(p.pid), 1000, 0) : '';
    f.elements[`d_${p.pid}`].checked = prazo.dias > 0 && itens.has(p.pid) && (!prazo.pids.size || prazo.pids.has(p.pid));
  }
  f.elements.dias.value = prazo.dias || '';
  f.querySelector('[data-pedido]').hidden = tipo === 'divida' || tipo === 'preco';
  f.querySelector('.assunto').textContent = { pedido: 'É um pedido.', divida: 'Quer saber quanto deve. Escolha quem é.', preco: 'Quer saber o preço.', outro: 'Não entendi. Preencha o pedido ou responda.' }[tipo];
  refazer(f);
}

export const TELAS = {
  mensagem() {
    const texto = recebido; recebido = '';
    if (texto) setTimeout(() => { const f = document.querySelector('form[data-f=mensagem]'); if (f) { f.elements.msg.value = texto; entender(f); } });
    return { titulo: 'Mensagem do cliente', formulario: true, corpo: `<form data-f="mensagem" data-tipo="outro">
      <label class="campo">Mensagem<textarea name="msg" rows="4" placeholder="No WhatsApp: segure, Copiar, e cole aqui"></textarea></label>
      <p class="apoio assunto" role="status"></p>
      ${campo('Quem mandou', 'nome', 'maxlength="40" list="quemMandou"')}<datalist id="quemMandou">${[...app.E.clientes.values()].map((c) => `<option value="${esc(c.nome)}">`).join('')}</datalist>
      <div data-pedido><h3>Pedido</h3>${aVenda().map((p) => `<div class="pedido-linha"><label class="campo">${esc(p.nome)} · ${reais(precoDe(p))}<input name="m_${p.pid}" inputmode="decimal" placeholder="0"></label><label class="opcao"><input type="checkbox" name="d_${p.pid}"> paga depois</label></div>`).join('')}
        ${campo('Depois de quantos dias', 'dias', 'inputmode="numeric" placeholder="15"')}
        ${campo('Entregar no dia', 'data', `type="date" value="${diaLocal()}" min="${diaLocal()}"`)}</div>
      <label class="campo">Resposta<textarea name="resposta" rows="8" required></textarea></label>
      <button class="botao">Confirmar e responder</button></form>` };
  },
};

export const FORMULARIOS = {
  async mensagem(f) {
    const texto = f.elements.resposta.value.trim(), nome = f.elements.nome.value.trim();
    if (!texto) return torrada('Escreva a resposta.');
    const c = cliente(nome), itens = f.querySelector('[data-pedido]').hidden ? [] : lerForm(f);
    if (!itens.length) return app.concluir(() => zap(c?.tel, texto, 'Resposta'));
    if (!nome) return torrada('Escreva quem pediu.');
    for (const p of aVenda()) if (f.elements[`m_${p.pid}`].value.trim() && precisaNumero(f, `m_${p.pid}`, p.un === 'un' ? 'inteiro' : 'peso') == null) return;
    const cid = c?.cid || banco.novoId(), depois = itens.filter((i) => i.depois).map((i) => i.pid);
    const varios = c ? [] : [{ tipo: 'cliente', dados: { cid, nome, tel: '' } }];
    varios.push({ tipo: 'encomenda', dados: { eid: banco.novoId(), cid, itens: itens.map(({ depois: _, ...i }) => i), obs: '', total: itens.reduce((s, i) => s + valorItem(i.preco, i.qtd), 0), sinal: 0, data: f.elements.data.value || somarDias(diaLocal(), 1), forma: 'pix',
      ...(depois.length && { depois: { itens: depois, dias: Number(f.elements.dias.value) || 15 } }) } });
    if (await lancarVarios(varios, 'Encomenda anotada')) app.concluir(() => zap(c?.tel, texto, 'Resposta'));
  },
};

globalThis.document?.addEventListener('input', (ev) => {
  const f = ev.target.form; if (f?.dataset.f !== 'mensagem') return;
  if (ev.target.name === 'msg') return entender(f);
  if (ev.target.name === 'resposta') f.dataset.minha = '1'; else refazer(f);
});
globalThis.document?.addEventListener('change', (ev) => { const f = ev.target.form; if (f?.dataset.f === 'mensagem' && ev.target.type === 'checkbox') refazer(f); });
