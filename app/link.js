// Link de pedido: o cliente escolhe os produtos e a mensagem chega pronta no WhatsApp da loja.
import * as banco from './banco.js';
import { app, esc, campo, lancar, linkZap, torrada } from './comum.js';
import { precoDe } from './promo.js';

export function montarLink(zap, lista, base = location.href) {
  const dados = { z: zap.replace(/\D/g, ''), p: lista.map((p) => [p.nome, precoDe(p), p.un]) };
  const texto = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(dados))));
  return `${new URL('../pedir/', base).href}#${texto}`;
}
const aVenda = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

export const TELAS = {
  linkPedido() {
    const zap = app.E.config.zapPedidos || '', lista = aVenda();
    const link = zap && lista.length ? montarLink(zap, lista) : '';
    return { titulo: 'Link de pedido', corpo: `<p class="apoio">O cliente abre, escolhe e o pedido chega no seu WhatsApp. Depois: copiar, e colar em "Responder mensagem do cliente".</p>
      <form data-f="zapPedidos">${campo('WhatsApp da loja, com DDD', 'zap', `inputmode="tel" required value="${esc(zap)}"`)}<button class="botao claro">Salvar número</button></form>
      ${link ? `<button class="botao" data-a="copiarLink" data-link="${esc(link)}">Copiar link</button><a class="botao claro" target="_blank" rel="noopener" href="${esc(linkZap('', `Faça seu pedido por aqui: ${link}`))}">Mandar para um cliente</a><a class="botao claro" target="_blank" rel="noopener" href="${esc(link)}">Ver como o cliente vê</a><p class="apoio">Mudou preço? Copie o link de novo.</p>` : `<p class="apoio">${lista.length ? 'Salve o número para gerar o link.' : 'Cadastre produtos com preço primeiro.'}</p>`}` };
  },
};
export const FORMULARIOS = {
  async zapPedidos(f) {
    const zap = f.elements.zap.value.replace(/\D/g, '');
    if (zap.length < 10) return torrada('Falta o DDD.');
    if (await lancar('config', { zapPedidos: zap }, 'Número salvo')) { document.activeElement?.blur(); app.desenhar(); }
  },
};
export const ACOES = {
  async copiarLink(b) {
    try { await navigator.clipboard.writeText(b.dataset.link); torrada('Link copiado'); } catch { prompt('Copie o link:', b.dataset.link); }
  },
};
