// Promoção de um produto: preço menor até uma data. Vale na venda, na encomenda e na oferta do dia.
import { diaLocal, somarDias, reais } from './nucleo.js';
import { app, esc, campo, num, emTexto, folha, fechar, lancar, precisaNumero, torrada, icone, vazio } from './comum.js';

export const emPromo = (p) => p.promo > 0 && p.promo < p.preco && (!p.promoAte || p.promoAte >= diaLocal());
export const precoDe = (p) => (emPromo(p) ? p.promo : p.preco);
export const etiquetaPreco = (p) => emPromo(p) ? `<s>${reais(p.preco)}</s> ${reais(p.promo)} / ${p.un}` : `${reais(p.preco)} / ${p.un}`;

const vendaveis = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0).sort((a, b) => emPromo(b) - emPromo(a) || a.nome.localeCompare(b.nome, 'pt-BR'));

export const TELAS = {
  promocoes() {
    const lista = vendaveis();
    return { titulo: 'Promoção', corpo: lista.length ? `<p class="apoio">Toque no produto para pôr ou tirar.</p><div class="lista">${lista.map((p) => `<button data-a="promover" data-id="${p.pid}">
      <span class="nome-item">${esc(p.nome)}<small>${emPromo(p) ? `até ${p.promoAte.slice(8)}/${p.promoAte.slice(5, 7)}` : 'preço normal'}</small></span><span class="valor ${emPromo(p) ? 'na-promo' : ''}">${etiquetaPreco(p)}</span></button>`).join('')}</div>`
      : vazio('oferta', 'Cadastre um produto com preço primeiro.', 'Cadastrar produto', 'produto') };
  },
};

export const ACOES = {
  promover(b) {
    const p = app.E.produtos.get(b.dataset.id);
    folha(`<h2>${icone('oferta')} ${esc(p.nome)}</h2><p>Preço normal: ${reais(p.preco)}</p>
      ${campo('Preço na promoção (R$)', 'promo', `${num} required value="${emPromo(p) ? emTexto(p.promo, 100, 2) : ''}"`)}
      ${campo('Até que dia', 'ate', `type="date" required min="${diaLocal()}" value="${emPromo(p) ? p.promoAte : somarDias(diaLocal(), 7)}"`)}
      <button class="botao promo">Salvar promoção</button>${emPromo(p) ? `<button type="button" class="botao perigo" data-a="tirarPromo" data-id="${p.pid}">Tirar da promoção</button>` : ''}`, async (f) => {
      const promo = precisaNumero(f, 'promo', 'dinheiro'); if (promo == null) return;
      if (promo >= p.preco) return torrada('Precisa ser menor que o preço normal.');
      const promoAte = f.elements.ate.value; if (!promoAte) return;
      fechar(); await lancar('produto', { pid: p.pid, nome: p.nome, promo, promoAte }, 'Promoção salva');
    });
  },
  async tirarPromo(b) { const p = app.E.produtos.get(b.dataset.id); fechar(); await lancar('produto', { pid: p.pid, nome: p.nome, promo: 0, promoAte: '' }, 'Promoção tirada'); },
};
