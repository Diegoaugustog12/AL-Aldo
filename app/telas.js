import { calcular, resumo, valorItem, lerNumero, reais, quantia, FORMAS, MAQUINAS, UNIDADES } from './nucleo.js';
import * as banco from './banco.js';

const PERFIS = {
  aldo: { nome: 'Aldo', ordem: ['estoque', 'fiado', 'dinheiro', 'historico'] },
  livia: { nome: 'Lívia', ordem: ['dinheiro', 'fiado', 'estoque', 'historico'] },
};
let perfil = document.documentElement.dataset.perfil === 'livia' ? 'livia' : 'aldo';
const EMOJIS = ['🧀', '🥚', '🥛', '🧈', '🍯', '🥩', '🐖', '🐔', '🐄', '🍞', '🥬', '📦'];
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const autor = () => banco.situacao.sessao?.nome || PERFIS[perfil].nome;
const hora = (q) => new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = (q) => new Date(q).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

let E = calcular([]), pilha = [{ tela: 'inicio' }], carrinho = new Map(), periodo = 'hoje', acaoFolha = null;
const aqui = () => pilha[pilha.length - 1];

// ---------- Peças ----------
const figura = (p) => `<div class="figura" aria-hidden="true">${/^data:image\/jpeg;base64,[\w+/=]+$/.test(p.foto || '') ? `<img src="${p.foto}" alt="">` : esc(p.emoji || '📦')}</div>`;
const fichas = (nome, opcoes, valor, classe = '') => `<div class="fichas">${Object.entries(opcoes).map(([k, t]) =>
  `<label><input type="radio" name="${nome}" value="${esc(k)}" ${k === valor ? 'checked' : ''}><span class="${classe}">${esc(t)}</span></label>`).join('')}</div>`;
const grupo = (titulo, html) => `<fieldset><legend>${titulo}</legend>${html}</fieldset>`;
const campo = (rotulo, nome, extra = '', dica = '') => `<label class="campo">${rotulo}${dica ? `<small>${dica}</small>` : ''}<input name="${nome}" autocomplete="off" ${extra}></label>`;
const num = 'inputmode="decimal" placeholder="0,00"';
const emTexto = (n, div, casas) => n == null ? '' : (n / div).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 3, useGrouping: false });
const nomeForma = (forma, maquina) => forma === 'cartao' && MAQUINAS[maquina] ? `Cartão ${MAQUINAS[maquina]}` : FORMAS[forma];
const produtosAtivos = () => [...E.produtos.values()].filter((p) => p.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const clientesOrdenados = () => [...E.clientes.values()].sort((a, b) => (b.deve > 0) - (a.deve > 0) || a.nome.localeCompare(b.nome, 'pt-BR'));

// ---------- Instalar na tela inicial ----------
const raiz = document.documentElement.dataset.raiz;
const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ehIphone = /iPhone|iPad/.test(navigator.userAgent);
let convite = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); convite = e; if (!$('main form')) desenhar(); });
function cartaInstalar() {
  if (!raiz || instalado) return '';
  if (ehIphone) return '<div class="carta aviso"><h2>Coloque o app na tela do iPhone</h2><p>No Safari, toque em <b>Compartilhar</b> e depois em <b>Adicionar à Tela de Início</b>. Use sempre pelo ícone.</p></div>';
  return convite ? '<div class="carta aviso"><h2>Coloque o app na tela do celular</h2><button class="botao" data-a="instalar">Instalar</button></div>' : '';
}

// ---------- Telas ----------
const TELAS = {
  inicio() {
    const hoje = resumo(E, ...intervalo('hoje'));
    const deve = [...E.clientes.values()].reduce((s, c) => s + Math.max(0, c.deve), 0);
    const acabando = produtosAtivos().filter((p) => p.estoque <= (p.minimo || 0)).length;
    const cartoes = {
      estoque: ['📦', 'Estoque', acabando ? `${acabando} acabando` : 'O que tem na loja'],
      fiado: ['📒', 'Fiado', deve ? `${reais(deve)} a receber` : 'Ninguém devendo'],
      dinheiro: ['💰', 'Dinheiro', 'Entrou, saiu e lucro'],
      historico: ['🕘', 'Lançados', 'Ver e corrigir'],
    };
    return { titulo: `Olá, ${esc(autor())}`, corpo: `
      ${previa ? `<div class="carta"><p class="apoio">Prévia com dados de exemplo. Mexa à vontade.</p><div class="duas">${Object.entries(PERFIS).map(([k, x]) => `<button class="botao ${k === perfil ? '' : 'claro'}" data-a="verComo" data-id="${k}">App ${k === 'aldo' ? 'do' : 'da'} ${x.nome}</button>`).join('')}</div></div>` : ''}
      ${cartaInstalar()}${E.parecidos.slice(0, 1).map(cartaParecido).join('')}
      <div class="inicio">
        <button class="principal" data-a="ir" data-tela="vender"><span class="emoji" aria-hidden="true">🛒</span><span>Vender<br><small>Hoje: ${reais(hoje.vendeu)} em ${hoje.numVendas} ${hoje.numVendas === 1 ? 'venda' : 'vendas'}</small></span></button>
        ${PERFIS[perfil].ordem.map((k) => `<button data-a="ir" data-tela="${k}"><span class="emoji" aria-hidden="true">${cartoes[k][0]}</span><span>${cartoes[k][1]}<br><small>${cartoes[k][2]}</small></span></button>`).join('')}
      </div>` };
  },

  vender() {
    const lista = produtosAtivos();
    if (!lista.length) return { titulo: 'Vender', corpo: vazio('🧀', 'Cadastre o primeiro produto para começar a vender.', 'Cadastrar produto', 'produto') };
    return { titulo: 'Vender', carrinho: true, corpo: `<div class="produtos">${lista.map((p) => {
      const no = carrinho.get(p.pid);
      return `<button class="produto ${no ? 'no-carrinho' : ''}" data-a="por" data-id="${p.pid}">${figura(p)}<b>${esc(p.nome)}</b>
        <span class="preco">${reais(p.preco)} / ${p.un}</span><span class="${p.estoque <= 0 ? 'baixo' : ''}">Tem ${quantia(p.estoque, p.un)}</span>
        ${no ? `<span class="conta">${quantia(no.qtd, '').trim()}</span>` : ''}</button>`;
    }).join('')}</div>` };
  },

  estoque() {
    const lista = produtosAtivos();
    if (!lista.length) return { titulo: 'Estoque', corpo: vazio('📦', 'Nenhum produto ainda.', 'Cadastrar produto', 'produto') };
    const bloco = (titulo, itens) => itens.length ? `<h2>${titulo}</h2><div class="lista">${itens.map((p) => `<button data-a="ir" data-tela="verProduto" data-id="${p.pid}">
      <span>${esc(p.emoji || '📦')} ${esc(p.nome)}<small>${reais(p.preco)} / ${p.un}</small></span>
      <span class="valor ${p.estoque <= (p.minimo || 0) ? 'negativo' : ''}">${quantia(p.estoque, p.un)}</span></button>`).join('')}</div>` : '';
    return { titulo: 'Estoque', corpo: `
      <button class="botao" data-a="chegou">Chegou mercadoria</button>
      ${bloco('Do sítio', lista.filter((p) => p.origem === 'sitio'))}
      ${bloco('Comprado de fora', lista.filter((p) => p.origem !== 'sitio'))}
      <button class="botao claro" data-a="ir" data-tela="produto">Novo produto</button>` };
  },

  verProduto({ id }) {
    const p = E.produtos.get(id);
    return { titulo: esc(p.nome), corpo: `
      <div class="carta"><span class="apoio">Tem na loja</span><span class="grande ${p.estoque < 0 ? 'negativo' : ''}">${quantia(p.estoque, p.un)}</span>
        ${p.estoque < 0 ? '<p>Foi vendido mais do que estava lançado. Conte e corrija abaixo.</p>' : ''}
        <div class="linha"><span>Vende por</span><b>${reais(p.preco)} / ${p.un}</b></div>
        <div class="linha"><span>Custa</span><b>${p.custo == null ? 'não informado' : `${reais(p.custo)} / ${p.un}`}</b></div>
        ${p.custo == null ? '' : `<div class="linha"><span>Ganha</span><b>${reais(p.preco - p.custo)} / ${p.un}</b></div>`}</div>
      <button class="botao" data-a="ir" data-tela="entrada" data-id="${id}">Chegou mais</button>
      <div class="duas"><button class="botao claro" data-a="contar" data-id="${id}">Contei agora</button><button class="botao claro" data-a="perdeu" data-id="${id}">Estragou</button></div>
      <button class="botao claro" data-a="ir" data-tela="produto" data-id="${id}">Mudar preço ou dados</button>` };
  },

  produto({ id }) {
    const p = E.produtos.get(id) || { un: 'un', emoji: '🧀', origem: 'sitio' };
    return { titulo: id ? 'Mudar produto' : 'Novo produto', formulario: true, corpo: `<form data-f="produto">
      ${campo('Nome', 'nome', `required maxlength="40" value="${esc(p.nome)}" placeholder="Ex.: Queijo minas"`)}
      ${grupo('Figura', fichas('emoji', Object.fromEntries(EMOJIS.map((e) => [e, e])), p.emoji, 'so-emoji'))}
      <label class="campo">Foto (se quiser)<input type="file" name="foto" accept="image/*"></label>
      ${grupo('De onde vem', fichas('origem', { sitio: 'Do nosso sítio', fora: 'Comprado de fora' }, p.origem))}
      ${grupo('Vende por', fichas('un', UNIDADES, p.un))}
      ${campo('Preço de venda (R$)', 'preco', `${num} required value="${emTexto(p.preco, 100, 2)}"`)}
      ${campo('Quanto custa para vocês (R$)', 'custo', `${num} value="${p.custo == null ? '' : emTexto(Math.round(p.custo), 100, 2)}"`, 'Sem isso, o lucro não sai certo. Pode preencher depois.')}
      ${id ? '' : campo('Quantos tem agora', 'estoque', 'inputmode="decimal" placeholder="0"')}
      ${campo('Avisar quando tiver só', 'minimo', `inputmode="decimal" placeholder="0" value="${p.minimo ? emTexto(p.minimo, 1000, 0) : ''}"`)}
      <button class="botao">Salvar</button>
      ${id ? '<button type="button" class="botao perigo" data-a="tirarProduto" data-id="' + id + '">Parar de vender</button>' : ''}</form>` };
  },

  entrada({ id }) {
    const p = E.produtos.get(id), sitio = p.origem === 'sitio';
    return { titulo: `Chegou: ${esc(p.nome)}`, formulario: true, corpo: `<form data-f="entrada">
      ${campo(`Quantos chegaram (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required placeholder="0"')}
      ${grupo('De onde veio', fichas('origem', { sitio: 'Do nosso sítio', compra: 'Comprei' }, sitio ? 'sitio' : 'compra'))}
      <div data-so="compra" ${sitio ? 'hidden' : ''} style="display:grid;gap:14px">
        ${campo('Quanto pagou no total (R$)', 'valor', num)}
        ${campo('De quem comprou', 'fornecedor', `maxlength="40" value="${esc(ultimoFornecedor(id))}"`)}
        ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão', depois: 'Pagar depois' }, 'dinheiro'))}
      </div>
      <button class="botao">Salvar</button></form>` };
  },

  fiado() {
    const lista = clientesOrdenados();
    const total = lista.reduce((s, c) => s + Math.max(0, c.deve), 0);
    return { titulo: 'Fiado', corpo: `
      <div class="carta"><span class="apoio">Total a receber</span><span class="grande">${reais(total)}</span></div>
      ${lista.length ? `<div class="lista">${lista.map((c) => `<button data-a="ir" data-tela="cliente" data-id="${c.cid}"><span>${esc(c.nome)}</span><span class="valor">${situacaoCliente(c)}</span></button>`).join('')}</div>`
        : '<p class="apoio">Os clientes aparecem aqui quando você vende fiado.</p>'}
      <button class="botao claro" data-a="novoCliente">Novo cliente</button>` };
  },

  cliente({ id }) {
    const c = E.clientes.get(id);
    return { titulo: esc(c.nome), corpo: `
      <div class="carta"><span class="apoio">${c.deve < 0 ? 'Tem de crédito' : 'Deve'}</span><span class="grande">${reais(Math.abs(c.deve))}</span></div>
      <button class="botao" data-a="receber" data-id="${id}">Recebi um pagamento</button>
      <div class="duas"><button class="botao claro" data-a="mandarConta" data-id="${id}">Mandar a conta</button><button class="botao claro" data-a="mudarCliente" data-id="${id}">Mudar nome</button></div>
      ${c.historico.length ? `<div class="lista">${[...c.historico].reverse().map((h) => `<button data-a="ver" data-id="${h.id}"><span>${{ venda: 'Levou', antes: 'Já devia', recebimento: 'Pagou' }[h.tipo]}<small>${dia(h.quando)} às ${hora(h.quando)}</small></span><span class="valor">${h.tipo === 'recebimento' ? '− ' : ''}${reais(h.valor)}</span></button>`).join('')}</div>` : ''}` };
  },

  dinheiro() {
    const r = resumo(E, ...intervalo(periodo));
    const maior = r.ranking[0]?.valor || 1;
    const formas = Object.entries(r.formas).sort((a, b) => b[1] - a[1]);
    const contas = [...E.aPagar.values()];
    return { titulo: 'Dinheiro', corpo: `
      ${fichas('periodo', { hoje: 'Hoje', semana: '7 dias', mes: 'Este mês', passado: 'Mês passado' }, periodo)}
      <div class="carta"><h2>Lucro da loja</h2><span class="grande ${r.lucro < 0 ? 'negativo' : ''}">${reais(r.lucro)}</span>
        ${r.margem == null ? '' : `<span class="apoio">De cada R$ 100 vendidos, sobram ${reais(Math.round(r.margem * 10000))}</span>`}
        <div class="linha"><span>Vendeu (com fiado)</span><span>${reais(r.vendeu)}</span></div>
        <div class="linha"><span>Custo dos produtos</span><span>− ${reais(r.custo)}</span></div>
        ${r.perdas ? `<div class="linha"><span>Estragou</span><span>− ${reais(r.perdas)}</span></div>` : ''}
        <div class="linha"><span>Despesas da loja</span><span>− ${reais(r.despesasLoja)}</span></div>
        ${r.semCusto.size ? `<p class="erro-caixa carta">O lucro está maior que o real. Falta o custo de: ${[...r.semCusto].map((p) => esc(E.produtos.get(p)?.nome || 'produto')).join(', ')}.</p>` : ''}</div>
      <div class="carta"><h2>Dinheiro que andou</h2>
        <div class="linha"><b>Entrou</b><b>${reais(r.entrou)}</b></div>
        ${formas.map(([k, v]) => `<div class="linha apoio"><span>${nomeForma(...k.split(':'))}</span><span>${reais(v)}</span></div>`).join('')}
        <div class="linha"><b>Saiu</b><b>${reais(r.saiu)}</b></div>
        ${r.despesasSitio ? `<div class="linha apoio"><span>Despesas do sítio</span><span>${reais(r.despesasSitio)}</span></div>` : ''}</div>
      <button class="botao" data-a="ir" data-tela="despesa">Lançar despesa</button>
      ${contas.length ? `<h2>Contas a pagar</h2><div class="lista">${contas.map((c) => `<button data-a="pagarConta" data-id="${c.id}"><span>${esc(c.texto)}<small>${dia(c.quando)} · toque para pagar</small></span><span class="valor">${reais(c.valor)}</span></button>`).join('')}</div>` : ''}
      ${r.ranking.length ? `<div class="carta"><h2>O que mais vende</h2>${r.ranking.slice(0, 8).map((x) => { const p = E.produtos.get(x.pid); return `<div>
        <div class="linha"><span>${esc(p?.nome || 'Produto')}</span><b>${reais(x.valor)}</b></div>
        <div class="linha apoio"><span>${quantia(x.qtd, p?.un || '')}</span><span>${x.custoCompleto ? `ganhou ${reais(x.valor - x.custo)}` : 'sem custo'}</span></div>
        <div class="barra"><i style="width:${Math.max(3, (x.valor / maior) * 100)}%"></i></div></div>`; }).join('')}</div>` : ''}` };
  },

  despesa() {
    return { titulo: 'Lançar despesa', formulario: true, corpo: `<form data-f="despesa">
      ${campo('Com o que gastou', 'descricao', 'required maxlength="60" placeholder="Ex.: ração, embalagem, luz"')}
      ${campo('Quanto (R$)', 'valor', `${num} required`)}
      ${grupo('Foi para', fichas('area', { loja: 'A loja', sitio: 'O sítio' }, perfil === 'aldo' ? 'sitio' : 'loja'))}
      ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'dinheiro'))}
      <button class="botao">Salvar</button></form>` };
  },

  historico() {
    const lista = E.historico.filter((l) => !['anula', 'distintas'].includes(l.tipo)).reverse().slice(0, 150);
    return { titulo: 'Lançados', corpo: lista.length ? `<div class="lista">${lista.map((l) => { const [t, v] = descrever(l); const no = E.anulados.has(l.id);
      return `<button data-a="ver" data-id="${l.id}"><span class="${no ? 'riscado' : ''}">${esc(t)}<small>${esc(l.autor)} · ${dia(l.criado_em)} às ${hora(l.criado_em)}${no ? ' · cancelado' : ''}</small></span><span class="valor ${no ? 'riscado' : ''}">${v}</span></button>`; }).join('')}</div>` : vazio('🕘', 'Nada lançado ainda.') };
  },

  ajustes() {
    const s = banco.situacao, n = banco.pendentes();
    return { titulo: 'Situação', corpo: `
      <div class="carta"><h2>${!banco.temNuvem ? 'Modo teste' : n ? `${n} esperando para enviar` : 'Tudo salvo na nuvem'}</h2>
        <p>${s.soMemoria ? 'Aqui na prévia nada fica guardado: ao fechar, some tudo.' : !banco.temNuvem ? 'Tudo fica só neste aparelho. A nuvem ainda não foi ligada.' : n ? 'Está guardado neste celular. Vai sozinho quando tiver internet com o app aberto.' : 'O outro celular já pode receber.'}</p>
        ${s.erro && s.erro !== 'internet' ? `<p class="negativo">A nuvem recusou o envio (${esc(s.erro)}). Nada foi perdido.</p>` : ''}</div>
      ${banco.temNuvem ? `<button class="botao" data-a="sincronizar">Enviar agora</button>` : ''}
      ${previa ? '' : `<button class="botao claro" data-a="copia">Guardar uma cópia de tudo</button>
      <label class="campo">Trazer uma cópia guardada<input type="file" accept=".json,application/json" data-a="restaurar"></label>`}` };
  },
};

const vazio = (emoji, texto, botao, tela) => `<div class="vazio"><span class="emoji" aria-hidden="true">${emoji}</span><p>${texto}</p>${botao ? `<button class="botao" data-a="ir" data-tela="${tela}">${botao}</button>` : ''}</div>`;
const situacaoCliente = (c) => c.deve > 0 ? reais(c.deve) : c.deve < 0 ? `crédito ${reais(-c.deve)}` : 'em dia';
const ultimoFornecedor = (pid) => [...E.historico].reverse().find((l) => l.tipo === 'entrada' && l.dados.pid === pid && l.dados.fornecedor)?.dados.fornecedor || '';
const nomeCliente = (cid) => E.clientes.get(cid)?.nome || 'cliente';
const textoItens = (d) => d.itens.map((i) => `${quantia(i.qtd, E.produtos.get(i.pid)?.un || '')} ${E.produtos.get(i.pid)?.nome || 'produto'}`).join(', ');

function cartaParecido({ antes, depois }) {
  const venda = depois.tipo === 'venda';
  return `<div class="carta aviso"><h2>${venda ? 'É a mesma venda?' : 'É o mesmo pagamento?'}</h2>
    <p>${esc(antes.autor)} lançou às ${hora(antes.criado_em)} e ${esc(depois.autor)} às ${hora(depois.criado_em)}: <b>${venda ? esc(textoItens(depois.dados)) : esc(nomeCliente(depois.dados.cid))}, ${reais(venda ? depois.dados.total : depois.dados.valor)}</b></p>
    <div class="duas"><button class="botao" data-a="mesma" data-id="${depois.id}">É a mesma</button><button class="botao claro" data-a="saoDuas" data-id="${antes.id}" data-outra="${depois.id}">São duas</button></div></div>`;
}

function descrever(l) {
  const d = l.dados, p = E.produtos.get(d.pid);
  switch (l.tipo) {
    case 'venda': return [`Venda${d.cid ? ` para ${nomeCliente(d.cid)}` : ''}: ${textoItens(d)}`, reais(d.total)];
    case 'recebimento': return [`${nomeCliente(d.cid)} pagou`, reais(d.valor)];
    case 'entrada': return [`Chegou ${quantia(d.qtd, p?.un || '')} ${p?.nome || ''}`, d.origem === 'compra' ? `− ${reais(d.valor)}` : ''];
    case 'despesa': return [`Despesa: ${d.descricao}`, `− ${reais(d.valor)}`];
    case 'ajuste': return [`${d.motivo === 'perda' ? 'Estragou' : 'Contagem'}: ${p?.nome || ''}`, quantia(d.delta, p?.un || '')];
    case 'produto': return [`Produto: ${d.nome || p?.nome}${d.ativo === false ? ' (parou de vender)' : ''}`, d.preco != null ? reais(d.preco) : ''];
    case 'cliente': return [`Cliente: ${d.nome}`, d.deveAntes ? reais(d.deveAntes) : ''];
    case 'pagamento': { const c = banco.lancamentos.get(d.alvo); return ['Conta paga', c ? `− ${reais(c.dados.valor)}` : '']; }
    default: return [l.tipo, ''];
  }
}

function intervalo(qual) {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const amanha = new Date(a); amanha.setDate(a.getDate() + 1);
  if (qual === 'semana') { const i = new Date(a); i.setDate(a.getDate() - 6); return [+i, +amanha]; }
  if (qual === 'mes') return [+new Date(a.getFullYear(), a.getMonth(), 1), +new Date(a.getFullYear(), a.getMonth() + 1, 1)];
  if (qual === 'passado') return [+new Date(a.getFullYear(), a.getMonth() - 1, 1), +new Date(a.getFullYear(), a.getMonth(), 1)];
  return [+a, +amanha];
}

// ---------- Desenho ----------
function desenhar(rolarTopo) {
  if (banco.temNuvem && !banco.situacao.sessao) return desenharLogin();
  const { tela, id } = aqui(), t = TELAS[tela]({ id });
  $('#topo').innerHTML = `${pilha.length > 1 ? '<button class="voltar" data-a="voltar" aria-label="Voltar">‹</button>' : ''}<h1>${t.titulo}</h1><button class="sinal" id="sinal" data-a="situacao"></button>`;
  const m = $('main');
  m.innerHTML = (banco.situacao.precisaEntrar ? '<div class="carta aviso"><h2>Entre de novo para enviar</h2><p>Pode continuar usando. O que lançar fica guardado aqui.</p><button class="botao" data-a="reentrar">Entrar</button></div>' : '') + t.corpo;
  m.className = t.carrinho && carrinho.size ? 'com-carrinho' : '';
  desenharCarrinho(t.carrinho);
  desenharSinal();
  if (rolarTopo) scrollTo(0, 0);
}

function desenharSinal() {
  const s = $('#sinal'); if (!s) return;
  const n = banco.pendentes(), erro = banco.situacao.erro && banco.situacao.erro !== 'internet';
  const [classe, texto] = !banco.temNuvem ? ['espera', 'Teste'] : erro || banco.situacao.precisaEntrar ? ['erro', n ? `${n} não enviado${n > 1 ? 's' : ''}` : 'Sem envio']
    : n ? ['espera', `${n} esperando`] : !navigator.onLine || banco.situacao.erro ? ['espera', 'Sem internet'] : ['', 'Salvo'];
  s.className = `sinal ${classe}`; s.innerHTML = `<i></i>${texto}`;
}

function desenharCarrinho(mostra) {
  const c = $('#carrinho');
  c.hidden = !mostra || !carrinho.size;
  if (c.hidden) { c.innerHTML = ''; return; }
  const itens = [...carrinho.values()];
  c.innerHTML = `<div><div class="itens">${itens.map((i) => { const p = E.produtos.get(i.pid); return `<div class="item">
      <button class="nome" data-a="mudarItem" data-id="${i.pid}">${esc(p.nome)}<small>${quantia(i.qtd, p.un)} × ${reais(i.preco)}</small></button>
      <button class="redondo" data-a="menos" data-id="${i.pid}" aria-label="Tirar ${esc(p.nome)}">−</button>
      ${p.un === 'kg' ? '' : `<button class="redondo" data-a="mais" data-id="${i.pid}" aria-label="Mais ${esc(p.nome)}">+</button>`}</div>`; }).join('')}</div>
    <div class="total"><span>Total</span><strong>${reais(totalCarrinho())}</strong></div>
    <div class="pagar"><button class="botao" data-a="pagar" data-forma="dinheiro">Dinheiro</button><button class="botao" data-a="pagar" data-forma="pix">Pix</button>
      <button class="botao" data-a="pagar" data-forma="cartao">Cartão</button><button class="botao amarelo" data-a="pagar" data-forma="fiado">Fiado</button></div></div>`;
}
const totalCarrinho = () => [...carrinho.values()].reduce((s, i) => s + valorItem(i.preco, i.qtd), 0);

function desenharLogin(aviso = '') {
  $('#topo').innerHTML = `<h1>${PERFIS[perfil].nome}, entre no app</h1>`;
  $('#carrinho').hidden = true;
  $('main').innerHTML = `${cartaInstalar()}<form data-f="login"><p>Só precisa fazer isso uma vez, com internet.</p>
    <label class="campo">E-mail<input name="email" type="email" autocomplete="username" required></label>
    <label class="campo">Senha<input name="senha" type="password" autocomplete="current-password" required></label>
    <p class="negativo" role="alert">${esc(aviso)}</p><button class="botao">Entrar</button></form>`;
}

// ---------- Folha (janela de baixo) e torrada ----------
function folha(html, aoEnviar) {
  acaoFolha = aoEnviar || null;
  const d = $('#folha');
  d.innerHTML = `<form class="folha" data-f="folha">${html}<button type="button" class="botao claro" data-a="fechar">Voltar</button></form>`;
  if (!d.open) d.showModal();
}
const fechar = () => { acaoFolha = null; if ($('#folha').open) $('#folha').close(); };
let relogio;
const torradaEl = $('#torrada');
function torrada(texto, botao, acao) {
  clearTimeout(relogio);
  const t = torradaEl;
  // Dentro da janela aberta, senão ficaria escondida atrás dela.
  ($('#folha').open ? $('#folha') : document.body).append(t);
  t.innerHTML = `<span>${esc(texto)}</span>${botao ? `<button>${botao}</button>` : ''}`;
  if (botao) $('button', t).onclick = () => { t.hidden = true; acao(); };
  t.hidden = false;
  relogio = setTimeout(() => { t.hidden = true; }, botao ? 8000 : 3500);
}

async function lancar(tipo, dados, texto) {
  try {
    const [l] = await banco.lancar([{ tipo, dados }], autor());
    if (texto) torrada(texto, 'Desfazer', () => lancar('anula', { alvo: l.id }).then((ok) => ok && torrada('Desfeito')));
    return l;
  } catch (e) {
    console.error(e);
    torrada('NÃO foi salvo. O celular pode estar sem espaço. Tente de novo.');
    return null;
  }
}

const previa = document.documentElement.dataset.previa === 'sim';
const subir = (n = 1) => { pilha.splice(Math.max(1, pilha.length - n)); desenhar(true); };
const ir = (tela, id) => { pilha.push({ tela, id }); if (!previa) history.pushState(null, ''); desenhar(true); };
// No celular, o botão Voltar do Android e a seta da tela fazem o mesmo caminho.
let descer = 1;
const voltar = (n) => { descer = typeof n === 'number' ? n : 1; if (previa) subir(descer); else history.go(-descer); };
// Fecha a tela atual depois de salvar.
const concluir = () => { if (pilha.length > 1) voltar(); else desenhar(true); };
addEventListener('popstate', () => {
  if ($('#folha').open) { fechar(); history.pushState(null, ''); return; }
  subir(descer); descer = 1;
});

function precisaNumero(form, nome, tipo, minimo = 1) {
  const v = lerNumero(form.elements[nome].value, tipo);
  if (v == null || v < minimo) { torrada('Confira o número.'); form.elements[nome].focus(); return null; }
  return v;
}

// ---------- Toques ----------
const ACOES = {
  ir: (b) => ir(b.dataset.tela, b.dataset.id),
  voltar: () => voltar(), fechar,
  verComo(b) { perfil = b.dataset.id; desenhar(); },
  situacao: () => { if (aqui().tela !== 'ajustes') ir('ajustes'); },
  sincronizar: () => banco.sincronizar().then(() => desenhar()),
  reentrar: () => desenharLogin(),
  async instalar() { const c = convite; convite = null; await c?.prompt(); desenhar(); },

  por(b) {
    torradaEl.hidden = true; // Não tampa os botões de pagamento da próxima venda.
    const p = E.produtos.get(b.dataset.id);
    if (p.un === 'kg') return ACOES.mudarItem(b);
    ACOES.mais(b);
  },
  mais(b) {
    const p = E.produtos.get(b.dataset.id), i = carrinho.get(p.pid);
    carrinho.set(p.pid, { pid: p.pid, qtd: (i?.qtd || 0) + 1000, preco: i?.preco ?? p.preco });
    desenhar();
  },
  menos(b) {
    const i = carrinho.get(b.dataset.id), kg = E.produtos.get(b.dataset.id).un === 'kg';
    if (kg || i.qtd <= 1000) carrinho.delete(b.dataset.id); else i.qtd -= 1000;
    desenhar();
  },
  mudarItem(b) {
    const p = E.produtos.get(b.dataset.id), i = carrinho.get(p.pid);
    folha(`<h2>${esc(p.nome)}</h2>${campo(p.un === 'kg' ? 'Quantos quilos' : `Quantidade (${UNIDADES[p.un]})`, 'qtd', `inputmode="decimal" required placeholder="${p.un === 'kg' ? '0,500' : '1'}" value="${i ? emTexto(i.qtd, 1000, 0) : ''}"`, p.un === 'kg' ? 'Meio quilo é 0,5' : '')}
      ${campo(`Preço por ${UNIDADES[p.un]} (R$)`, 'preco', `${num} required value="${emTexto(i?.preco ?? p.preco, 100, 2)}"`, 'Mude só se deu desconto')}<button class="botao">Pronto</button>`, (f) => {
      const qtd = precisaNumero(f, 'qtd', 'peso'); if (qtd == null) return;
      const preco = precisaNumero(f, 'preco', 'dinheiro', 0); if (preco == null) return;
      carrinho.set(p.pid, { pid: p.pid, qtd, preco }); fechar(); desenhar();
    });
  },
  pagar(b) {
    const forma = b.dataset.forma;
    if (forma === 'cartao') return folha(`<h2>Qual maquininha?</h2>${Object.entries(MAQUINAS).map(([k, t]) => `<button type="button" class="botao" data-a="vender" data-forma="cartao" data-maquina="${k}">${t}</button>`).join('')}`);
    if (forma === 'fiado') return folha(`<h2>Fiado para quem?</h2>${E.clientes.size ? `<div class="lista">${clientesOrdenados().map((c) => `<button type="button" data-a="vender" data-forma="fiado" data-cid="${c.cid}"><span>${esc(c.nome)}</span><span class="valor">${situacaoCliente(c)}</span></button>`).join('')}</div>` : ''}
      ${campo('Cliente novo', 'nome', 'required maxlength="40" placeholder="Nome"')}<button class="botao">Vender para cliente novo</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      const cid = await acharOuCriarCliente(nome); if (cid) vender('fiado', { cid });
    });
    vender(forma);
  },
  vender: (b) => vender(b.dataset.forma, b.dataset.maquina ? { maquina: b.dataset.maquina } : { cid: b.dataset.cid }),

  chegou() {
    folha(`<h2>O que chegou?</h2><div class="lista">${produtosAtivos().map((p) => `<button type="button" data-a="chegouEste" data-id="${p.pid}"><span>${esc(p.emoji || '')} ${esc(p.nome)}</span></button>`).join('')}</div>`);
  },
  chegouEste(b) { fechar(); ir('entrada', b.dataset.id); },
  contar(b) {
    const p = E.produtos.get(b.dataset.id);
    folha(`<h2>Quantos tem de verdade?</h2><p>No app consta ${quantia(p.estoque, p.un)}.</p>${campo(`Contei (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required')}<button class="botao">Corrigir</button>`, async (f) => {
      const q = precisaNumero(f, 'qtd', 'peso', 0); if (q == null) return;
      const delta = q - E.produtos.get(p.pid).estoque; fechar();
      if (!delta) return torrada('Já estava certo');
      await lancar('ajuste', { pid: p.pid, delta, motivo: 'contagem' }, 'Estoque corrigido');
    });
  },
  perdeu(b) {
    const p = E.produtos.get(b.dataset.id);
    folha(`<h2>Quanto estragou?</h2>${campo(`Quantidade (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required')}<button class="botao">Dar baixa</button>`, async (f) => {
      const q = precisaNumero(f, 'qtd', 'peso'); if (q == null) return;
      fechar(); await lancar('ajuste', { pid: p.pid, delta: -q, motivo: 'perda' }, 'Baixa feita');
    });
  },
  async tirarProduto(b) {
    const p = E.produtos.get(b.dataset.id);
    if (await lancar('produto', { pid: p.pid, nome: p.nome, ativo: false }, `${p.nome} saiu da venda`)) { carrinho.delete(p.pid); voltar(Math.min(2, pilha.length - 1)); }
  },

  novoCliente() {
    folha(`<h2>Novo cliente</h2>${campo('Nome', 'nome', 'required maxlength="40"')}${campo('Já deve quanto? (R$)', 'deve', num, 'Do caderno, se tiver')}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      const deve = f.elements.deve.value.trim() ? precisaNumero(f, 'deve', 'dinheiro', 0) : 0; if (deve == null) return;
      if (buscarCliente(nome)) return torrada('Já existe um cliente com esse nome.');
      fechar(); await lancar('cliente', { cid: banco.novoId(), nome, deveAntes: deve }, `${nome} cadastrado`);
    });
  },
  mudarCliente(b) {
    const c = E.clientes.get(b.dataset.id);
    folha(`<h2>Mudar nome</h2>${campo('Nome', 'nome', `required maxlength="40" value="${esc(c.nome)}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      fechar(); await lancar('cliente', { cid: c.cid, nome }, 'Nome mudado');
    });
  },
  receber(b) {
    const c = E.clientes.get(b.dataset.id);
    folha(`<h2>${esc(c.nome)} pagou quanto?</h2>${campo('Valor (R$)', 'valor', `${num} required value="${c.deve > 0 ? emTexto(c.deve, 100, 2) : ''}"`, 'Se pagou só uma parte, mude o valor')}
      ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', 'cartao:infinitepay': 'Cartão InfinitePay', 'cartao:mercadopago': 'Cartão Mercado Pago' }, 'dinheiro'))}<button class="botao">Receber</button>`, async (f) => {
      const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
      const [forma, maquina] = f.elements.forma.value.split(':'); fechar();
      await lancar('recebimento', { cid: c.cid, valor, forma, ...(maquina && { maquina }) }, `Recebido ${reais(valor)}`);
    });
  },
  mandarConta(b) {
    const c = E.clientes.get(b.dataset.id);
    compartilhar(`Olá, ${c.nome}! Sua conta na lojinha:\n\n${c.historico.slice(-15).map((h) => `${dia(h.quando)}  ${{ venda: 'compra', antes: 'conta anterior', recebimento: 'pagamento' }[h.tipo]}  ${reais(h.valor)}`).join('\n')}\n\nTotal: ${c.deve < 0 ? `crédito de ${reais(-c.deve)}` : reais(c.deve)}\n\nSem valor fiscal`);
  },
  pagarConta(b) {
    const c = E.aPagar.get(b.dataset.id);
    folha(`<h2>Pagar ${reais(c.valor)}?</h2><p>${esc(c.texto)}</p>${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'pix'))}<button class="botao">Já paguei</button>`, async (f) => {
      const forma = f.elements.forma.value; fechar(); await lancar('pagamento', { alvo: c.id, forma }, 'Conta paga');
    });
  },

  ver(b) {
    const l = banco.lancamentos.get(b.dataset.id), [t, v] = descrever(l), anulado = E.anulados.get(l.id);
    folha(`<h2>${esc(t)}</h2>${v ? `<span class="grande">${v}</span>` : ''}${l.dados.forma ? `<p>${nomeForma(l.dados.forma, l.dados.maquina)}</p>` : ''}<p class="apoio">${esc(l.autor)}, ${dia(l.criado_em)} às ${hora(l.criado_em)}</p>
      ${anulado ? `<p class="negativo">Cancelado por ${esc(anulado.autor)}</p>` : `${l.tipo === 'venda' ? `<button type="button" class="botao" data-a="comprovante" data-id="${l.id}">Mandar comprovante</button>` : ''}
      ${['produto', 'cliente'].includes(l.tipo) ? '' : `<button type="button" class="botao perigo" data-a="cancelar" data-id="${l.id}">Cancelar este lançamento</button><p class="apoio">Se lançou errado, cancele e lance de novo.</p>`}`}`);
  },
  async cancelar(b) { const id = b.dataset.id; fechar(); await lancar('anula', { alvo: id }) && torrada('Cancelado'); },
  comprovante(b) {
    const l = banco.lancamentos.get(b.dataset.id), d = l.dados;
    compartilhar(`COMPROVANTE\n${dia(l.criado_em)} às ${hora(l.criado_em)}\n\n${d.itens.map((i) => { const p = E.produtos.get(i.pid); return `${quantia(i.qtd, p.un)} ${p.nome}  ${reais(valorItem(i.preco, i.qtd))}`; }).join('\n')}\n\nTotal: ${reais(d.total)}\nPagamento: ${nomeForma(d.forma, d.maquina)}\n\nSem valor fiscal`);
  },
  async mesma(b) { await lancar('anula', { alvo: b.dataset.id }) && torrada('Ficou só uma'); },
  async saoDuas(b) { await lancar('distintas', { a: b.dataset.id, b: b.dataset.outra }) && torrada('Ficaram as duas'); },

  copia() {
    const lista = E.historico.map(({ id, tipo, dados, autor: a, criado_em }) => ({ id, tipo, dados, autor: a, criado_em }));
    const u = URL.createObjectURL(new Blob([JSON.stringify(lista)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: u, download: `copia-loja-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  },
};

let vendendo = false;
async function vender(forma, extra = {}) {
  if (vendendo || !carrinho.size) return;
  vendendo = true;
  const itens = [...carrinho.values()].map((i) => ({ ...i })), total = totalCarrinho();
  fechar();
  try {
    if (await lancar('venda', { itens, total, forma, ...extra }, `Vendido: ${reais(total)}${forma === 'fiado' ? ` fiado para ${nomeCliente(extra.cid)}` : ''}`)) { carrinho = new Map(); desenhar(true); }
  } finally { vendendo = false; }
}

const simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const buscarCliente = (nome) => [...E.clientes.values()].find((c) => simples(c.nome) === simples(nome));
async function acharOuCriarCliente(nome) {
  const c = buscarCliente(nome); if (c) return c.cid;
  const cid = banco.novoId();
  return (await lancar('cliente', { cid, nome })) ? cid : null;
}

async function compartilhar(texto) {
  fechar();
  if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(texto); torrada('Copiado. Cole no WhatsApp.'); }
  catch { folha(`<h2>Copie o texto</h2><p style="white-space:pre-wrap;user-select:text;-webkit-user-select:text">${esc(texto)}</p>`); }
}

// Reduz a foto para poucos KB, para enviar rápido mesmo com internet ruim.
async function reduzirFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const e = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * e), height: Math.round(img.naturalHeight * e) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}

const FORMULARIOS = {
  folha: (f) => acaoFolha?.(f),
  async login(f) {
    try { await banco.entrar(f.elements.email.value.trim(), f.elements.senha.value); desenhar(true); }
    catch (e) { $('[role=alert]', f).textContent = e.message; }
  },
  async produto(f) {
    const { id } = aqui(), antes = E.produtos.get(id);
    const nome = f.elements.nome.value.trim(); if (!nome) return;
    const preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return;
    const d = { pid: id || banco.novoId(), nome, preco, un: f.elements.un.value, origem: f.elements.origem.value, emoji: f.elements.emoji.value, ativo: true };
    for (const [n, tipo] of [['custo', 'dinheiro'], ['minimo', 'peso']]) {
      if (!f.elements[n].value.trim()) { if (n === 'minimo') d.minimo = 0; continue; }
      const v = precisaNumero(f, n, tipo, 0); if (v == null) return;
      // Só grava o custo se a pessoa mudou, para não estragar o custo médio.
      if (n !== 'custo' || antes?.custo == null || Math.round(antes.custo) !== v) d[n] = v;
    }
    let estoque = 0;
    if (!id && f.elements.estoque.value.trim()) { estoque = precisaNumero(f, 'estoque', 'peso', 0); if (estoque == null) return; }
    const foto = f.elements.foto.files[0];
    if (foto) { try { d.foto = await reduzirFoto(foto); } catch { return torrada('Não consegui abrir essa foto. Tente outra.'); } }
    if (!(await lancar('produto', d))) return;
    if (estoque) await lancar('ajuste', { pid: d.pid, delta: estoque, motivo: 'contagem' });
    torrada(id ? 'Produto atualizado' : 'Produto cadastrado'); concluir();
  },
  async entrada(f) {
    const { id } = aqui(), p = E.produtos.get(id);
    const qtd = precisaNumero(f, 'qtd', 'peso'); if (qtd == null) return;
    const d = { pid: id, qtd, origem: f.elements.origem.value };
    if (d.origem === 'compra') {
      d.valor = precisaNumero(f, 'valor', 'dinheiro'); if (d.valor == null) return;
      d.forma = f.elements.forma.value; d.fornecedor = f.elements.fornecedor.value.trim();
    }
    if (await lancar('entrada', d, `Entrou ${quantia(qtd, p.un)}`)) concluir();
  },
  async despesa(f) {
    const descricao = f.elements.descricao.value.trim(); if (!descricao) return;
    const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
    if (await lancar('despesa', { descricao, valor, area: f.elements.area.value, forma: f.elements.forma.value }, 'Despesa lançada')) concluir();
  },
};

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-a]');
  if (b && ACOES[b.dataset.a]) ACOES[b.dataset.a](b);
});
let ocupado = false;
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ocupado) return;
  ocupado = true;
  try { await FORMULARIOS[ev.target.dataset.f]?.(ev.target); } finally { ocupado = false; }
});
document.addEventListener('change', async (ev) => {
  const c = ev.target;
  if (c.name === 'periodo') { periodo = c.value; desenhar(); }
  if (c.name === 'origem' && $('[data-so=compra]')) $('[data-so=compra]').hidden = c.value !== 'compra';
  if (c.dataset.a === 'restaurar' && c.files[0]) {
    try { const n = await banco.importar(JSON.parse(await c.files[0].text())); torrada(n ? `${n} lançamentos trazidos` : 'Já estava tudo aqui'); }
    catch { torrada('Esse arquivo não é uma cópia do app.'); }
  }
});
$('#folha').addEventListener('close', () => { acaoFolha = null; });

function aoMudar(dadosMudaram) {
  if (dadosMudaram) {
    E = calcular(banco.lancamentos.values());
    for (const pid of carrinho.keys()) if (!E.produtos.has(pid)) carrinho.delete(pid);
  }
  // Não redesenha por cima de quem está digitando.
  const digitando = $('main form');
  if (digitando || !dadosMudaram && !banco.situacao.precisaEntrar) desenharSinal(); else desenhar();
}

try {
  await banco.abrir(aoMudar);
  E = calcular(banco.lancamentos.values());
  if (previa && !banco.lancamentos.size) await banco.importar(globalThis.EXEMPLO());
  desenhar(true);
} catch (e) {
  console.error(e);
  $('main').innerHTML = '<div class="carta erro-caixa"><h2>O app não conseguiu abrir os dados</h2><p>Feche e abra de novo. Se continuar, não apague o ícone: o que não foi enviado está guardado nele.</p></div>';
}
if ('serviceWorker' in navigator && raiz) {
  navigator.serviceWorker.register(`${raiz}sw.js`).catch(console.error);
}
