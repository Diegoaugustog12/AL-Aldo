// Cadastro: categorias, tipos de animal, taxa da maquininha e bônus do cliente.
import { MAQUINAS, reais, valorItem } from './nucleo.js';
import { app, esc, icone, fichas, grupo, campo, num, emTexto, folha, fechar, confirmar, lancar, precisaNumero, torrada, simples, categoria } from './comum.js';
import * as banco from './banco.js';

const BASE = {
  produto: { queijo: 'Queijos', leite: 'Leite', ovo: 'Ovos', horta: 'Horta', derivado: 'Manteiga e doces', carne: 'Carnes', outro: 'Outros' },
  bicho: { bovino: 'Vaca e boi', porco: 'Porco', galinha: 'Galinha', pato: 'Pato', ganso: 'Ganso', cavalo: 'Cavalo', outro: 'Outro' },
};
const ativos = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false);
const animaisAqui = () => [...app.E.animais.values()].filter((a) => a.ativo !== false && a.qtd > 0 && !a.saiu);
const emUso = (tipo, k) => tipo === 'produto' ? ativos().filter((p) => categoria(p) === k) : animaisAqui().filter((a) => a.especie === k);

/** Opções que aparecem nas telas: as de fábrica e as criadas, menos as excluídas. */
export function opcoes(tipo) {
  const o = { ...BASE[tipo] };
  if (tipo === 'bicho') for (const a of animaisAqui()) if (a.especie && !o[a.especie]) o[a.especie] = a.especie;
  for (const c of app.E.categorias.values()) {
    if (c.grupo !== tipo) continue;
    if (c.apagada && !emUso(tipo, c.chave).length) delete o[c.chave]; else o[c.chave] = c.nome || o[c.chave] || c.chave;
  }
  const { outro, ...resto } = o;
  return { ...resto, outro };
}
const PISTAS = [['derivado', /doce|manteiga|geleia|iogurte|nata|compota|rapadura/], ['queijo', /queijo|mussarela|mucarela|ricota|requeij|parmesao|coalho|minas|canastra/], ['ovo', /\bovos?\b|caipira/], ['leite', /leite/], ['carne', /carne|linguica|frango|toucinho|torresmo|banha|lombo|pernil|costela/]];
/** Palpite pelo nome: primeiro as categorias cadastradas, depois palavras conhecidas. */
export function adivinhar(nome) {
  const n = simples(nome), tem = opcoes('produto');
  const pelaLista = Object.entries(tem).find(([k, t]) => k !== 'outro' && n.includes(simples(t).replace(/s$/, '')));
  const pista = PISTAS.find(([k, re]) => tem[k] && re.test(n));
  return (pista?.[0] === 'derivado' ? pista[0] : pelaLista?.[0] || pista?.[0]) || 'outro';
}
export const temCategoria = (k) => Boolean(opcoes('produto')[k]);

/** Cria (ou recupera) pelo nome e devolve a chave. */
export async function criarCategoria(tipo, nome) {
  const igual = Object.entries({ ...BASE[tipo], ...opcoes(tipo) }).find(([, n]) => simples(n) === simples(nome));
  const antiga = [...app.E.categorias.values()].find((c) => c.grupo === tipo && simples(c.nome || '') === simples(nome));
  const chave = igual?.[0] || antiga?.chave || `c${banco.novoId().slice(0, 8)}`;
  const ok = await lancar('categoria', { grupo: tipo, chave, nome: igual?.[1] || nome, apagada: false }, `${nome} cadastrado`);
  return ok ? chave : null;
}

// ---------- Listas livres: categorias que são só um nome ----------
const BASE_LIVRE = { parceiro: [], comprador: [], motivo: ['Casa', 'Lanche', 'Empréstimo', 'Doação'], gbicho: ['Leite de manhã', 'Leite de manhã e tarde', 'Leite à tarde', 'Na seca', 'Parindo'],
  avtipo: ['Vacinar', 'Dar remédio', 'Não tirar leite', 'Mudar de pasto', 'Observação'] };
export function lista(tipo) {
  const todos = new Map(BASE_LIVRE[tipo].map((m) => [`${tipo}:${simples(m)}`, m]));
  for (const [k, v] of Object.entries(app.E.config)) if (k.startsWith(`${tipo}:`)) { if (v) todos.set(k, v); else todos.delete(k); }
  return [...todos.values()];
}
// A nuvem só aceita categoria nova de quem cuida do dinheiro; para os outros o nome vale só neste registro.
export const criarNaLista = async (tipo, nome) => { if (banco.pode('dinheiro')) await lancar('config', { [`${tipo}:${simples(nome)}`]: nome }); };

// ---------- Segurar uma categoria: modificar ou excluir ----------
// Janela própria, por cima da que estiver aberta, para não perder o que foi preenchido.
function janela(html) {
  const d = document.createElement('dialog');
  d.className = 'menu-cat';
  d.innerHTML = `${html}<button type="button" class="botao claro" data-fechar>Voltar</button>`;
  d.addEventListener('close', () => d.remove());
  d.querySelector('[data-fechar]').onclick = () => d.close();
  document.body.append(d); d.showModal();
  return d;
}
const DONO = { comprador: 'dinheiro', parceiro: 'dinheiro', motivo: 'dinheiro', gbicho: 'dinheiro', avtipo: 'dinheiro' };
export function segurarOpcao(rotulo) {
  const campoDela = rotulo.querySelector('input'), { name, value } = campoDela, texto = rotulo.textContent.trim();
  const tipo = { cat: 'produto', especie: 'bicho' }[name];
  if (name === 'grupo' && (['Loja', 'Sítio', 'Casa'].includes(value) || !banco.admin())) return false;
  if (!['cat', 'especie', 'motivo', 'gbicho', 'avtipo', 'parceiro', 'comprador', 'grupo', 'fid'].includes(name) || ['', 'novo', 'nova', 'outro'].includes(value)) return false;
  if (DONO[name] && !banco.pode(DONO[name])) return false;
  const d = janela(`<h2>${esc(texto)}</h2>${name === 'grupo' ? '' : `<label class="campo">Nome<input value="${esc(texto)}" maxlength="30"></label><button type="button" class="botao" data-salvar>Salvar novo nome</button>`}
    <button type="button" class="botao perigo" data-excluir>Excluir</button>`);
  const mudarTela = (nome) => { rotulo.querySelector('span').textContent = nome; };
  d.querySelector('[data-salvar]')?.addEventListener('click', async () => {
    const nome = d.querySelector('input').value.trim(); if (!nome) return;
    d.close();
    if (nome === texto) return;
    if (tipo) { if (await lancar('categoria', { grupo: tipo, chave: value, nome, apagada: false }, 'Nome mudado')) mudarTela(nome); return; }
    if (name === 'fid') { if (await lancar('loja', { fid: value, nome }, 'Nome mudado')) mudarTela(nome); return; }
    if (!await lancar('config', { [`${name}:${simples(value)}`]: false, [`${name}:${simples(nome)}`]: nome }, 'Nome mudado')) return;
    if (name === 'gbicho') for (const a of [...app.E.animais.values()].filter((x) => x.grupo === value)) await lancar('animal', { aid: a.aid, nome: a.nome, grupo: nome });
    campoDela.value = nome; mudarTela(nome);
  });
  d.querySelector('[data-excluir]').addEventListener('click', async () => {
    d.close();
    if (tipo && emUso(tipo, value).length) return torrada(`Em uso: ${emUso(tipo, value).map((x) => x.nome).join(', ')}`);
    const ok = await (tipo ? lancar('categoria', { grupo: tipo, chave: value, nome: texto, apagada: true }, 'Excluído')
      : name === 'fid' ? lancar('loja', { fid: value, ativo: false }, 'Fornecedor excluído')
        : lancar('config', { [`${name === 'grupo' ? 'funcao' : name}:${simples(value)}`]: false }, 'Excluído'));
    if (ok) rotulo.remove();
  });
  return true;
}

// ---------- Bônus ----------
export const PREMIOS = { desconto: 'Desconto', porcento: 'Porcentagem', valor: 'Valor em dinheiro', produto: 'Um produto' };
export function bonusDe(cid) {
  const b = app.E.config.bonus;
  if (!b?.meta) return null;
  const comprou = app.E.vendas.filter((v) => v.dados.cid === cid).reduce((s, v) => s + v.itens.reduce((t, i) => t + (i.animal ? 0 : valorItem(i.preco, i.qtd)), 0), 0);
  const usados = app.E.bonus.filter((x) => x.cid === cid);
  const falta = comprou - usados.reduce((s, x) => s + x.meta, 0);
  return { ...b, comprou: falta, ganhou: falta >= b.meta, entregues: usados.length };
}
export function cartaoBonus(cid) {
  const b = bonusDe(cid);
  if (!b) return '';
  const parte = Math.min(100, Math.round((b.comprou / b.meta) * 100));
  return `<div class="carta beneficio"><h2>${icone('oferta')} Bônus do cliente</h2><progress max="100" value="${parte}" aria-label="${parte}% do bônus"></progress>
    <span>${b.ganhou ? `Ganhou: <b>${esc(b.premio || PREMIOS[b.tipo] || 'bônus')}</b>` : `Faltam ${reais(b.meta - b.comprou)}`}</span>
    ${b.ganhou ? `<button class="botao beneficio" data-a="entregarBonus" data-id="${cid}">Entreguei o bônus</button>` : ''}</div>`;
}

const linha = (tipo, [k, nome]) => {
  const n = emUso(tipo, k).length;
  return `<div class="linha-cadastro">${icone(tipo === 'produto' ? k : 'pata')}<span>${esc(nome)}<small>${n ? `${n} em uso` : 'nenhum'}</small></span>
    <button class="link" data-a="renomearCategoria" data-tipo="${tipo}" data-id="${k}">Mudar nome</button>
    ${k === 'outro' ? '' : `<button class="link perigo" data-a="excluirCategoria" data-tipo="${tipo}" data-id="${k}">Excluir</button>`}</div>`;
};
const porcento = (v) => v == null ? '' : emTexto(v, 100, 2);

export const TELAS = {
  cadastro() {
    const bloco = (tela, ic, nome) => `<button data-a="ir" data-tela="${tela}">${icone(ic)}<span>${nome}</span></button>`;
    return { titulo: 'Cadastro', corpo: `<div class="blocos">
      <button data-a="ir" data-tela="produto">${icone('caixa')}<span>Novo produto</span></button>
      ${bloco('tiposProduto', 'queijo', 'Categorias')}${bloco('fornecedores', 'loja', 'Fornecedores')}
      ${bloco('taxas', 'moeda', 'Maquininha')}${bloco('bonus', 'oferta', 'Bônus do cliente')}</div>` };
  },
  cadastroSitio() {
    const bloco = (tela, ic, nome) => `<button data-a="ir" data-tela="${tela}">${icone(ic)}<span>${nome}</span></button>`;
    return { titulo: 'Cadastro do sítio', corpo: `<div class="blocos">${bloco('novoAnimal', 'pata', 'Novo animal')}${bloco('tiposBicho', 'sitio', 'Tipos de animal')}</div>` };
  },
  tiposProduto() {
    return { titulo: 'Categorias', corpo: `<button class="botao" data-a="novaCategoria" data-id="produto">Nova categoria</button><div class="lista">${Object.entries(opcoes('produto')).map((x) => linha('produto', x)).join('')}</div>` };
  },
  tiposBicho() {
    return { titulo: 'Tipos de animal', corpo: `<button class="botao" data-a="novaCategoria" data-id="bicho">Novo tipo</button><div class="lista">${Object.entries(opcoes('bicho')).map((x) => linha('bicho', x)).join('')}</div>` };
  },
  taxas() {
    const t = app.E.config.taxas || {};
    return { titulo: 'Maquininha', formulario: true, corpo: `<form data-f="taxas"><p class="apoio">Quanto cada maquininha cobra por venda no cartão. Entra na conta do lucro. Pode deixar vazio.</p>
      ${Object.entries(MAQUINAS).map(([k, nome]) => campo(`${nome} (%)`, k, `${num} value="${porcento(t[k])}"`)).join('')}<button class="botao">Salvar</button></form>` };
  },
  bonus() {
    const b = app.E.config.bonus || {};
    return { titulo: 'Bônus do cliente', formulario: true, corpo: `<form data-f="bonus"><p class="apoio">Preencham quando decidirem. Vale para compras com o nome do cliente.</p>
      ${campo('A cada quanto em compras (R$)', 'meta', `${num} value="${b.meta ? emTexto(b.meta, 100, 2) : ''}"`, 'Vazio desliga o bônus.')}
      ${grupo('O que ele ganha', fichas('tipo', PREMIOS, b.tipo))}
      ${campo('Quanto ou o quê', 'premio', `maxlength="60" value="${esc(b.premio || '')}" placeholder="Ex.: 10%, R$ 5, um queijo"`)}
      <button class="botao">Salvar</button></form>` };
  },
};

export const FORMULARIOS = {
  async taxas(f) {
    const taxas = {};
    for (const k of Object.keys(MAQUINAS)) {
      if (!f.elements[k].value.trim()) continue;
      const v = precisaNumero(f, k, 'dinheiro', 0); if (v == null) return;
      if (v > 3000) return torrada('Confira a taxa: passou de 30%.');
      taxas[k] = v;
    }
    if (await lancar('config', { taxas }, 'Taxa salva')) app.concluir();
  },
  async bonus(f) {
    let meta = 0;
    if (f.elements.meta.value.trim()) { meta = precisaNumero(f, 'meta', 'dinheiro', 0); if (meta == null) return; }
    if (await lancar('config', { bonus: { meta, tipo: f.elements.tipo.value, premio: f.elements.premio.value.trim() } }, 'Bônus salvo')) app.concluir();
  },
};

export const ACOES = {
  renomearCategoria(b) {
    const { tipo, id } = b.dataset, atual = opcoes(tipo)[id];
    folha(`<h2>${esc(atual)}</h2>${campo('Nome', 'nome', `required maxlength="30" value="${esc(atual)}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      fechar(); await lancar('categoria', { grupo: tipo, chave: id, nome, apagada: false }, 'Nome mudado');
    });
  },
  novaCategoria(b) {
    const tipo = b.dataset.id;
    folha(`<h2>${tipo === 'bicho' ? 'Novo tipo de animal' : 'Nova categoria'}</h2>${campo('Nome', 'nome', `required maxlength="30" placeholder="${tipo === 'bicho' ? 'Ex.: Cabra, Coelho, Peru' : 'Ex.: Mel, Hortaliças'}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      fechar(); await criarCategoria(tipo, nome);
    });
  },
  excluirCategoria(b) {
    const { tipo, id } = b.dataset, nome = opcoes(tipo)[id], usando = emUso(tipo, id);
    if (usando.length) return folha(`<h2>Ainda em uso</h2><p>Tire primeiro: ${esc(usando.map((x) => x.nome).join(', '))}.</p>`, () => fechar());
    confirmar(`Excluir “${nome}”?`, 'O que já foi anotado continua no histórico.', 'Excluir', () => lancar('categoria', { grupo: tipo, chave: id, nome, apagada: true }, 'Excluído'));
  },
  entregarBonus(b) {
    const cid = b.dataset.id;
    confirmar('Entregou o bônus?', 'A contagem começa de novo.', 'Sim, entreguei', async () => {
      const bonus = bonusDe(cid);
      if (bonus?.ganhou) await lancar('bonus', { cid, meta: bonus.meta, premio: bonus.premio || '' }, 'Bônus entregue');
    });
  },
};
