// Vale a pena? Compara os caminhos de cada produto: produzir, comprar e revender, ou fazer com leite.
import { contaCaminho, reais } from './nucleo.js';
import { meta } from './analise.js';
import { app, esc, fichas, grupo, campo, num, emTexto, categoria, achavel, precisaNumero, lancar, lancarVarios, torrada, folha, fechar } from './comum.js';

const CAMINHOS = {
  leite: [['produzir', 'Criar vaca'], ['comprar', 'Comprar e revender']],
  queijo: [['proprio', 'Criar vaca e fazer'], ['leite', 'Comprar leite e fazer'], ['comprar', 'Comprar pronto']],
  ovo: [['produzir', 'Criar galinha'], ['comprar', 'Comprar e revender']],
  animal: [['produzir', 'Criar aqui'], ['engordar', 'Comprar filhote e engordar'], ['comprar', 'Comprar e revender']],
  outro: [['produzir', 'Fazer aqui'], ['comprar', 'Comprar e revender']],
};
CAMINHOS.derivado = CAMINHOS.queijo;
// Ideias para comparar, mesmo sem estar no estoque.
const IDEIAS = [['x-leitao', 'Leitão', 'animal'], ['x-porco', 'Porco gordo', 'animal'], ['x-galinha', 'Galinha caipira', 'animal'], ['x-frango', 'Frango caipira', 'animal'],
  ['x-pato', 'Pato', 'animal'], ['x-ganso', 'Ganso', 'animal'], ['x-bezerro', 'Bezerro', 'animal'],
  ['x-requeijao', 'Requeijão', 'derivado'], ['x-manteiga', 'Manteiga', 'derivado'], ['x-doce', 'Doce de leite', 'derivado']];
const TIPOS = { animal: 'Animal', derivado: 'Feito de leite', outro: 'Outro' };

// campo → [rótulo, tipo de número]
const CAMPOS = {
  preco: ['Vende cada um por (R$)', 'dinheiro'], qtd: ['Quantos vende por mês', 'peso'],
  compra: ['Paga em cada um (R$)', 'dinheiro'], precoLitro: ['Paga no litro de leite (R$)', 'dinheiro'],
  custoLitro: ['Custo do seu litro (R$)', 'dinheiro'], porUn: ['Litros de leite em cada um', 'peso'], insumos: ['Coalho, sal, embalagem em cada um (R$)', 'dinheiro'],
  racao: ['Ração e pasto no mês (R$)', 'dinheiro'], remedio: ['Vacina e remédio no mês (R$)', 'dinheiro'], funcionario: ['Funcionário no mês (R$)', 'dinheiro'],
  outros: ['Impostos, luz, frete e perdas no mês (R$)', 'dinheiro'], horas: ['Horas de trabalho no mês', 'peso'], invest: ['Gasto para começar (R$)', 'dinheiro'],
};
const DO_CAMINHO = {
  produzir: ['racao', 'remedio', 'funcionario'], engordar: ['compra', 'racao', 'remedio', 'funcionario'], comprar: ['compra'],
  proprio: ['porUn', 'custoLitro', 'insumos'], leite: ['porUn', 'precoLitro', 'insumos'],
};
const camposDe = (k) => ['preco', 'qtd', ...DO_CAMINHO[k], 'outros', 'horas', 'invest'];

const ativos = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.preco > 0);
function itens() {
  const lista = ativos().map((p) => ({ id: p.pid, nome: p.nome, un: p.un, preco: p.preco, custo: p.custo, tipo: CAMINHOS[categoria(p)] ? categoria(p) : 'outro', p }));
  const tem = (n) => lista.some((i) => i.nome.toLowerCase().includes(n.toLowerCase()));
  const meus = Object.values(app.E.custos).filter((c) => c.chave.startsWith('novo|')).map((c) => [c.chave.slice(5), c.nome, c.tipo]);
  return [...lista, ...[...meus, ...IDEIAS].filter(([, n]) => !tem(n)).map(([id, nome, tipo]) => ({ id, nome, un: 'un', tipo }))];
}
const salvo = (id, k) => app.E.custos[`${id}|${k}`];
const leiteDaLoja = () => ativos().find((p) => categoria(p) === 'leite');
function custoDoMeuLitro() {
  const l = leiteDaLoja(), d = l && salvo(l.pid, 'produzir');
  return d ? contaCaminho(d)?.custo : null;
}
const resultados = (i) => CAMINHOS[i.tipo].map(([k, nome]) => ({ k, nome, d: salvo(i.id, k), r: salvo(i.id, k) ? contaCaminho(salvo(i.id, k)) : null }));

const ORDENS = { ganho: 'Lucro no mês', margem: 'Margem', porHora: 'Por hora' };
let ordem = 'ganho';
export const escolherOrdem = (v) => { ordem = v; };
const valorDe = (r) => (r?.[ordem] == null ? -Infinity : r[ordem]);
const texto = (r) => (r[ordem] == null ? 'sem horas' : ordem === 'margem' ? `${Math.round(r.margem * 100)}%` : `${reais(r[ordem])}${ordem === 'porHora' ? '/h' : ''}`);
const melhor = (i) => resultados(i).filter((x) => x.r).sort((a, b) => valorDe(b.r) - valorDe(a.r))[0];
const linha = (a, b, classe = '') => `<div class="linha"><span>${a}</span><b class="${classe}">${b}</b></div>`;

export const TELAS = {
  valer() {
    const lista = itens().map((i) => ({ i, m: melhor(i) })).sort((a, b) => valorDe(b.m?.r) - valorDe(a.m?.r) || a.i.nome.localeCompare(b.i.nome, 'pt-BR'));
    const botao = ({ i, m }) => `<button data-a="ir" data-tela="valerProduto" data-id="${i.id}" ${achavel('valer', i.nome)}><span>${esc(i.nome)}<small>${m ? esc(m.nome) : 'toque para preencher'}</small></span><span class="valor ${m?.r.ganho < 0 ? 'negativo' : ''}">${m ? texto(m.r) : '›'}</span></button>`;
    const prontos = lista.filter((x) => x.m), faltam = lista.filter((x) => !x.m);
    return { titulo: 'Vale a pena?', corpo: `<div class="duas"><button class="botao" data-a="ir" data-tela="calc">Quanto pagar</button><button class="botao claro" data-a="novaComparacao">Outro produto</button></div>${fichas('ordemValer', ORDENS, ordem)}
      ${prontos.length ? `<h2 class="titulo-grupo">Do melhor para o pior</h2><div class="lista">${prontos.map(botao).join('')}</div>` : ''}
      ${faltam.length ? `<h2 class="titulo-grupo">Falta preencher</h2><div class="lista">${faltam.map(botao).join('')}</div>` : ''}` };
  },

  calc() {
    const um = (n, rotulo, extra = num) => campo(rotulo, n, extra);
    return { titulo: 'Quanto pagar', formulario: true, corpo: `<form data-f="calc" id="calc">
      ${um('compra', 'Quanto pedem em cada um (R$)')}${um('preco', 'Por quanto você vende (R$)')}${um('qtd', 'Quantos', 'inputmode="numeric" placeholder="1"')}
      <div id="resultado" aria-live="assertive"></div>
      <details class="dobra" id="mais"><summary><span>Tem mais gasto?</span></summary><div class="dentro">
        ${um('outros', 'Ração, frete, remédio: total (R$)')}${um('alvo', 'Margem que quer (%)', `inputmode="numeric" value="${meta()}"`)}</div></details>
      <button type="button" class="botao claro" data-a="limparConta">Nova conta</button></form>` };
  },

  valerProduto({ id }) {
    const i = itens().find((x) => x.id === id);
    if (!i) return { titulo: 'Vale a pena?', corpo: '<div class="carta">Produto não encontrado.</div>' };
    const lista = resultados(i).sort((a, b) => valorDe(b.r) - valorDe(a.r)), feitos = lista.filter((x) => x.r), top = feitos[0];
    const cartao = ({ k, nome, r }) => `<button class="caminho ${r && k === top.k && feitos.length > 1 ? 'melhor' : ''}" data-a="ir" data-tela="valerCaminho" data-id="${i.id}|${k}">
      <span class="linha"><b>${nome}</b><b>${r ? texto(r) : 'Preencher ›'}</b></span>
      ${r ? `<small>custa ${reais(r.custo)} · sobra ${reais(r.sobra)} por ${i.un}${r.meses ? ` · se paga em ${r.meses} ${r.meses === 1 ? 'mês' : 'meses'}` : ''}</small>` : ''}
      ${r && k === top.k && feitos.length > 1 ? '<em>Melhor</em>' : ''}</button>`;
    // Com vaca própria, o leite do queijo poderia ser vendido: compara os dois.
    const proprio = feitos.find((x) => x.k === 'proprio'), l = leiteDaLoja();
    let direto = '';
    if (proprio && l) {
      const litros = (proprio.d.porUn * proprio.d.qtd) / 1e6, ganho = Math.round((l.preco - proprio.d.custoLitro) * litros);
      direto = `<div class="carta"><h2>Leite ou queijo?</h2>${linha('Fazendo queijo', reais(proprio.r.ganho))}${linha(`Vendendo os ${litros.toLocaleString('pt-BR')} L`, reais(ganho))}
        <p>${proprio.r.ganho > ganho ? '<b>Melhor fazer queijo.</b>' : '<b>Melhor vender o leite.</b>'}</p></div>`;
    }
    return { titulo: esc(i.nome), corpo: `${fichas('ordemValer', ORDENS, ordem)}
      ${lista.map(cartao).join('')}${direto}
      ${top && i.p ? `<button class="botao claro" data-a="usarCusto" data-id="${i.id}|${top.k}">Usar custo de "${top.nome}"</button>` : ''}` };
  },

  valerCaminho({ id }) {
    const [pid, k] = id.split('|'), i = itens().find((x) => x.id === pid), d = salvo(pid, k) || {};
    if (!i) return { titulo: 'Vale a pena?', corpo: '<div class="carta">Produto não encontrado.</div>' };
    const inicial = { preco: i.preco, compra: k === 'comprar' ? i.custo : null, custoLitro: custoDoMeuLitro() };
    const um = (n) => {
      const [rotulo, tipo] = CAMPOS[n], v = d[n] || inicial[n];
      return campo(rotulo, n, `${tipo === 'dinheiro' ? num : 'inputmode="decimal"'} value="${v ? emTexto(v, tipo === 'dinheiro' ? 100 : 1000, tipo === 'dinheiro' ? 2 : 0) : ''}"`);
    };
    return { titulo: `${esc(i.nome)}: ${CAMINHOS[i.tipo].find(([x]) => x === k)[1]}`, formulario: true,
      corpo: `<form data-f="caminho" data-chave="${id}">${camposDe(k).map(um).join('')}<button class="botao">Calcular</button></form>` };
  },
};

// Calcula enquanto digita.
function calcularNaHora() {
  const f = document.querySelector('#calc'), saida = f.querySelector('#resultado');
  const ler = (n, tipo) => (f.elements[n].value.trim() ? app.ler(f.elements[n].value, tipo) || 0 : 0);
  const d = { compra: ler('compra', 'dinheiro'), preco: ler('preco', 'dinheiro'), qtd: ler('qtd', 'peso') || 1000, outros: ler('outros', 'dinheiro') };
  const alvo = Number(f.elements.alvo.value.replace(',', '.')) || meta(), r = d.compra > 0 ? contaCaminho(d) : null;
  if (!r) { saida.innerHTML = ''; return; }
  const [classe, frase] = r.sobra <= 0 ? ['ruim', 'Não vale'] : r.margem * 100 < alvo ? ['pouco', 'Ganha pouco'] : ['bom', 'Vale a pena'];
  const teto = Math.floor(d.preco * (1 - alvo / 100) - d.outros / (d.qtd / 1000));
  saida.innerHTML = `<div class="veredito ${classe}"><strong>${frase}</strong><span>${r.ganho < 0 ? 'perde' : 'ganha'} ${reais(Math.abs(r.ganho))} · ${Math.round(r.margem * 100)}%</span>
    ${teto > 0 ? `<b>Pague até ${reais(teto)} cada</b>` : ''}</div>`;
}
document.addEventListener('input', (ev) => { if (ev.target.closest('#calc')) calcularNaHora(); });

export const ACOES = {
  limparConta() { const f = document.querySelector('#calc'); f.reset(); calcularNaHora(); scrollTo(0, 0); f.elements.compra.focus(); },
  novaComparacao() {
    folha(`<h2>Outro produto</h2>${campo('Nome', 'nome', 'required maxlength="40" placeholder="Ex.: mel, peixe"')}${grupo('É o quê', fichas('tipo', TIPOS, 'outro'))}<button class="botao">Adicionar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return torrada('Escreva o nome.');
      if (itens().some((i) => i.nome.toLowerCase() === nome.toLowerCase())) return torrada('Esse já está na lista.');
      const id = `n${Date.now().toString(36)}`; fechar();
      if (await lancar('custos', { chave: `novo|${id}`, nome, tipo: f.elements.tipo.value }, 'Adicionado')) app.ir('valerProduto', id);
    });
  },
  async usarCusto(b) {
    const [pid, k] = b.dataset.id.split('|'), p = app.E.produtos.get(pid), r = contaCaminho(salvo(pid, k));
    await lancarVarios([{ tipo: 'produto', dados: { pid, nome: p.nome, custo: r.custo } }], 'Custo atualizado');
  },
};

export const FORMULARIOS = {
  calc() {}, // o Enter do teclado não recarrega a tela
  async caminho(f) {
    const chave = f.dataset.chave, d = { chave };
    for (const n of camposDe(chave.split('|')[1])) {
      if (!f.elements[n].value.trim()) { d[n] = 0; continue; }
      d[n] = precisaNumero(f, n, CAMPOS[n][1], 0); if (d[n] == null) return;
    }
    if (!d.preco || !d.qtd) return torrada('Diga o preço e quantos vende por mês.');
    if ('porUn' in d && !d.porUn) return torrada('Diga quantos litros vão em cada um.');
    if (await lancar('custos', d, 'Conta feita')) app.concluir();
  },
};
