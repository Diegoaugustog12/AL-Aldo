// Peças usadas por todas as telas.
import { calcular, diasAte, reais } from './nucleo.js';
import * as banco from './banco.js';

export const app = { E: calcular([]), perfil: document.documentElement.dataset.perfil === 'livia' ? 'livia' : 'aldo',
  previa: document.documentElement.dataset.previa === 'sim', busca: {}, filtro: {} };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const simples = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const hora = (q) => new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dia = (q) => new Date(q).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
export const dataBr = (d) => d.split('-').reverse().join('/');
export const prazo = (d) => { const n = diasAte(d); return n < -1 ? `atrasado ${-n} dias` : n === -1 ? 'era ontem' : n === 0 ? 'é hoje' : n === 1 ? 'amanhã' : `em ${n} dias`; };

// ---------- Ícones desenhados no próprio app ----------
const DESENHOS = {
  grafico: '<path d="M4 20V11M10 20V4M16 20v-6M2 20h20"/>',
  casa: '<path d="M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6"/>',
  loja: '<path d="M4 9l1-5h14l1 5M4 9h16M5 9v11h14V9M9 20v-6h6v6"/>',
  vender: '<path d="M3 4h2l2.5 11h10L20 7H6.5"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
  sitio: '<path d="M3 21V10l5-5 5 5v11M13 13h8v8H3M7 21v-5h3v5M17 13V9"/>',
  compras: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 016 0v2"/>',
  caixa: '<path d="M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9"/>',
  caderno: '<path d="M6 3h12v18H6zM6 7H4M6 12H4M6 17H4M10 8h4M10 12h4"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.700-1.500-3-1.500-1.700 0-3 .8-3 2s1.300 1.700 3 2 3 .8 3 2-1.300 2-3 2c-1.300 0-2.400-.5-3-1.500M12 6v2m0 8v2"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sino: '<path d="M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4"/>',
  seringa: '<path d="M17 3l4 4M19 5l-3 3M8 10l6 6M6 12l6-6 6 6-6 6H9l-3-3zM6 18l-3 3"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  queijo: '<path d="M3 11l13-6c3 .8 5 3 5 6v8H3zM3 11h18"/><circle cx="8" cy="15" r="1.3"/><circle cx="15" cy="15.500" r="1.6"/>',
  ovo: '<path d="M12 3c3.500 0 7 6.500 7 11a7 7 0 01-14 0c0-4.500 3.500-11 7-11z"/>',
  leite: '<path d="M8 3h8M9 3v4l-2 3v11h10V10l-2-3V3M7 14h10"/>',
  carne: '<path d="M5 8c3-4 9-5 13-2s3 9-2 12-11 3-13-1 0-6 2-9z"/><circle cx="10" cy="12" r="2.500"/>',
  outro: '<path d="M7 9h10l2 12H5zM9 9V7a3 3 0 016 0v2"/>',
  pata: '<circle cx="6" cy="10" r="2"/><circle cx="10" cy="5.500" r="2"/><circle cx="14" cy="5.500" r="2"/><circle cx="18" cy="10" r="2"/><path d="M12 11c-3 0-6 4.500-5 7 .8 2 3 1 5 1s4.200 1 5-1c1-2.500-2-7-5-7z"/>',
};
export const icone = (nome) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${DESENHOS[nome] || DESENHOS.outro}</svg>`;

// ---------- Campos ----------
export const fichas = (nome, opcoes, valor) => `<div class="fichas">${(Array.isArray(opcoes) ? opcoes : Object.entries(opcoes)).map(([k, t]) =>
  `<label><input type="radio" name="${nome}" value="${esc(k)}" ${k === valor ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const grupo = (titulo, html) => `<fieldset><legend>${titulo}</legend>${html}</fieldset>`;
export const campo = (rotulo, nome, extra = '', dica = '') => `<label class="campo">${rotulo}${dica ? `<small>${dica}</small>` : ''}<input name="${nome}" autocomplete="off" ${extra}></label>`;
export const num = 'inputmode="decimal" placeholder="0,00"';
export const emTexto = (n, div, casas) => n == null ? '' : (n / div).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 3, useGrouping: false });
export const vazio = (ic, texto, botao, tela) => `<div class="vazio">${icone(ic)}<p>${texto}</p>${botao ? `<button class="botao" data-a="ir" data-tela="${tela}">${botao}</button>` : ''}</div>`;

// ---------- Busca e filtros (filtra na tela, sem perder o teclado) ----------
export const busca = (chave, texto) => `<label class="procura">${icone('lupa')}<input type="search" class="busca" data-chave="${chave}" placeholder="${texto}" aria-label="${texto}" value="${esc(app.busca[chave] || '')}" autocomplete="off"></label>`;
export const filtros = (chave, opcoes) => `<div class="filtros">${Object.entries(opcoes).map(([k, t]) => `<button type="button" data-a="filtrar" data-chave="${chave}" data-id="${k}" class="${(app.filtro[chave] || '') === k ? 'ativo' : ''}">${t}</button>`).join('')}</div>`;
export const achavel = (chave, nome, cat = '') => `data-acha="${chave}" data-nome="${esc(simples(nome))}" data-cat="${esc(cat)}"`;
export function filtrar(onde = document) {
  const achados = new Map();
  for (const el of $$('[data-acha]', onde)) {
    const k = el.dataset.acha, ok = el.dataset.nome.includes(simples(app.busca[k] || '')) && (!app.filtro[k] || el.dataset.cat.split(' ').includes(app.filtro[k]));
    el.hidden = !ok;
    achados.set(k, (achados.get(k) || 0) + ok);
  }
  for (const el of $$('[data-grupo]', onde)) el.hidden = !el.querySelector('[data-acha]:not([hidden])');
  for (const el of $$('[data-nada]', onde)) el.hidden = achados.get(el.dataset.nada) !== 0;
}
export const nada = (chave) => `<p class="apoio" data-nada="${chave}" hidden>Nada encontrado.</p>`;

// ---------- Janela de baixo e aviso ----------
let aoEnviarFolha = null;
export function folha(html, aoEnviar) {
  aoEnviarFolha = aoEnviar || null;
  const d = $('#folha');
  d.innerHTML = `<form class="folha" data-f="folha">${html}<button type="button" class="botao claro" data-a="fechar">Voltar</button></form>`;
  filtrar(d);
  if (!d.open) d.showModal();
}
export const enviarFolha = (f) => aoEnviarFolha?.(f);
export const fechar = () => { aoEnviarFolha = null; if ($('#folha').open) $('#folha').close(); };
export const confirmar = (titulo, texto, sim, fn) => folha(`<h2>${titulo}</h2><p>${texto}</p><button class="botao">${sim}</button>`, () => { fechar(); fn(); });

let relogio;
const torradaEl = $('#torrada');
export const calarTorrada = () => { torradaEl.hidden = true; };
export function torrada(texto, botao, acao) {
  clearTimeout(relogio);
  const t = torradaEl;
  // Dentro da janela aberta, senão ficaria escondida atrás dela.
  ($('#folha').open ? $('#folha') : document.body).append(t);
  t.innerHTML = `<span>${esc(texto)}</span>${botao ? `<button>${botao}</button>` : ''}`;
  if (botao) $('button', t).onclick = () => { t.hidden = true; acao(); };
  t.hidden = false;
  relogio = setTimeout(() => { t.hidden = true; }, botao ? 8000 : 3500);
}

export const autor = () => banco.situacao.sessao?.nome || (app.perfil === 'livia' ? 'Lívia' : 'Aldo');
export async function lancarVarios(varios, texto) {
  try {
    const novos = await banco.lancar(varios, autor());
    if (texto) torrada(texto, 'Desfazer', async () => {
      if (await lancarVarios(novos.map((l) => ({ tipo: 'anula', dados: { alvo: l.id } })))) torrada('Desfeito');
    });
    return novos;
  } catch (e) {
    console.error(e);
    torrada('NÃO foi salvo. O celular pode estar sem espaço. Tente de novo.');
    return null;
  }
}
export const lancar = async (tipo, dados, texto) => (await lancarVarios([{ tipo, dados }], texto))?.[0] || null;
export function precisaNumero(form, nome, tipo, minimo = 1) {
  const v = app.ler(form.elements[nome].value, tipo);
  if (v == null || v < minimo) { torrada('Confira o número.'); form.elements[nome].focus(); return null; }
  return v;
}
export const dinheiro = reais;
export async function compartilhar(texto) {
  fechar();
  if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(texto); torrada('Copiado. Cole no WhatsApp.'); }
  catch { folha(`<h2>Copie o texto</h2><p class="copiar">${esc(texto)}</p>`); }
}

// Sem número, o WhatsApp pergunta para quem mandar.
export const linkZap = (tel, texto) => { const n = String(tel || '').replace(/\D/g, ''); return `https://wa.me/${n.length < 10 ? '' : `${n.length <= 11 ? '55' : ''}${n}`}?text=${encodeURIComponent(texto)}`; };
export const zap = (tel, texto, titulo) => folha(`<h2>${esc(titulo)}</h2><p class="copiar">${esc(texto)}</p><a class="botao" target="_blank" rel="noopener" href="${esc(linkZap(tel, texto))}">Abrir no WhatsApp</a>`);

export const fotoOk = (f) => /^data:image\/jpeg;base64,[\w+/=]+$/.test(f || '');
// Reduz a foto para poucos KB, para enviar rápido mesmo com internet ruim.
export async function reduzirFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const e = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * e), height: Math.round(img.naturalHeight * e) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}

export const categoria = (p) => p.cat || ({ '🧀': 'queijo', '🥛': 'leite', '🥚': 'ovo', '🥩': 'carne' })[p.emoji] || 'outro';
