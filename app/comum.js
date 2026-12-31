// Peças usadas por todas as telas.
import { calcular, diasAte, reais } from './nucleo.js';
import * as banco from './banco.js';
import { icone } from './icones.js';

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


export { icone };
// ---------- Campos ----------
export const fichas = (nome, opcoes, valor) => `<div class="fichas">${(Array.isArray(opcoes) ? opcoes : Object.entries(opcoes)).map(([k, t]) =>
  `<label><input type="radio" name="${nome}" value="${esc(k)}" ${k === valor ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const grupo = (titulo, html) => `<fieldset><legend>${titulo}</legend>${html}</fieldset>`;
// Lista fechada com setinha: mostra o escolhido e abre ao tocar.
export const escolha = (titulo, html) => `<details class="escolha"><summary><span>${titulo}</span><b></b></summary>${html}</details>`;
export function resumirEscolhas(raiz = document) {
  for (const d of raiz.querySelectorAll('details.escolha')) {
    const marcadas = [...new Set([...d.querySelectorAll('input:checked:not([data-a])')].map((c) => c.nextElementSibling?.textContent).filter(Boolean))];
    const texto = marcadas.join(', ') || 'Escolher';
    const b = d.querySelector('summary b');
    if (b.textContent !== texto) b.textContent = texto;
  }
}
// Nome como EU chamo a pessoa (autor vem gravado com o nome de cadastro).
export const quem = (nome) => banco.equipe.find((m) => m.nome_real === nome)?.nome || nome;
export const campo = (rotulo, nome, extra = '', dica = '') => `<label class="campo">${rotulo}${dica ? `<small>${dica}</small>` : ''}<input name="${nome}" autocomplete="off" ${extra}></label>`;
// Câmera e galeria separadas: no celular, um campo só esconde a câmera.
export const campoFoto = (rotulo = 'Foto (se quiser)') => `<div class="campo">${rotulo}<div class="duas foto"><label class="botao claro">Tirar foto<input type="file" name="fotoCamera" accept="image/*" capture="environment"></label><label class="botao claro">Escolher foto<input type="file" name="foto" accept="image/*"></label></div></div>`;
export const fotoEscolhida = (f) => f.elements.fotoCamera?.files[0] || f.elements.foto.files[0];
export const num = 'inputmode="decimal" placeholder="0,00"';
export const emTexto = (n, div, casas) => n == null ? '' : (n / div).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 3, useGrouping: false });
export const vazio = (ic, texto, botao, tela) => `<div class="vazio">${icone(ic)}<p>${texto}</p>${botao ? `<button class="botao" data-a="ir" data-tela="${tela}">${botao}</button>` : ''}</div>`;

// ---------- Busca e filtros (filtra na tela, sem perder o teclado) ----------
export const busca = (chave, texto) => `<label class="procura">${icone('lupa')}<input type="search" class="busca" data-chave="${chave}" placeholder="${texto}" aria-label="${texto}" value="${esc(app.busca[chave] || '')}" autocomplete="off"></label>`;
export const filtros = (chave, opcoes) => `<div class="filtros">${Object.entries(opcoes).map(([k, t]) => `<button type="button" data-a="filtrar" data-chave="${chave}" data-id="${k}" class="${(app.filtro[chave] || '') === k ? 'ativo' : ''}">${t}</button>`).join('')}</div>`;
export const achavel = (chave, nome, cat = '') => `data-acha="${chave}" data-nome="${esc(simples(nome))}" data-cat="${esc(cat)}"`;
// Um toque nos três pontinhos abre modificar, arquivar ou excluir (segurar também continua valendo).
const EDITAVEIS = ['cat', 'especie', 'motivo', 'gbicho', 'avtipo', 'parceiro', 'comprador', 'grupo', 'fid'];
const TRES = '<i class="pontos" data-mais role="button" aria-label="Modificar ou excluir"></i>';
function porPontinhos(onde) {
  const chips = $$('.fichas input', onde).filter((i) => EDITAVEIS.includes(i.name) && !['', 'novo', 'nova', 'outro'].includes(i.value)).map((i) => i.parentElement);
  for (const el of [...$$('[data-segurar]', onde), ...chips]) if (!el.querySelector('.pontos')) el.insertAdjacentHTML('beforeend', el.tagName === 'LABEL' ? TRES.replace('role="button" aria-label="Modificar ou excluir"', 'aria-hidden="true"') : TRES);
}
export function filtrar(onde = document) {
  porPontinhos(onde);
  const achados = new Map();
  for (const el of $$('[data-acha]', onde)) {
    const k = el.dataset.acha, ok = el.dataset.nome.includes(simples(app.busca[k] || '')) && (!app.filtro[k] || el.dataset.cat.split(' ').includes(app.filtro[k]))
      // Na busca em "Todos", o mesmo produto não aparece duas vezes.
      && !('repetido' in el.dataset && app.busca[k] && !app.filtro[k]);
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
export const confirmar = (titulo, texto, sim, fn) => folha(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><button class="botao">${sim}</button>`, () => { fechar(); fn(); });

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

// Sem mínimo, só avisa quando acaba. Com mínimo, avisa abaixo dele e com urgência na metade.
export const estoqueBaixo = (p) => p.minimo ? p.estoque < p.minimo : p.estoque <= 0;
export const estoqueCritico = (p) => Boolean(p.minimo) && p.estoque <= p.minimo / 2;
