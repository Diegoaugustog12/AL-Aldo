import { dobra } from './prazo.js';
import { paraDar } from './vacinas.js';
import { emAberto, calcular, resumo, diaLocal, quandoFoi, valorItem, lerNumero, reais, quantia, diasAte, FORMAS, MAQUINAS, UNIDADES } from './nucleo.js';
import * as banco from './banco.js';
import { ligarVoz } from './voz.js';
import './exemplo.js';
import * as perfil from './perfil.js';
import * as pessoas from './pessoas.js';
import { app, $, $$, esc, simples, hora, dia, dataBr, prazo, icone, fichas, grupo, campo, num, emTexto, vazio, busca, filtros, filtrar, achavel, nada,
  folha, enviarFolha, fechar, confirmar, torrada, calarTorrada, autor, lancar, lancarVarios, precisaNumero, compartilhar, reduzirFoto, fotoOk, campoFoto, fotoEscolhida, categoria, estoqueBaixo, estoqueCritico, zap, quem, escolha, resumirEscolhas } from './comum.js';
import * as sitio from './sitio.js';
import * as compras from './compras.js';
import * as prazoFiado from './prazo.js';
import * as segurar from './segurar.js';
import * as valer from './valer.js';
import * as encomendas from './encomendas.js';
import * as mensagem from './mensagem.js';
import * as hojeDia from './dia.js';
import * as assistente from './assistente.js';
import * as linkPedido from './link.js';
import { ligarCampos, ocupar } from './polimento.js';
import * as tarefas from './tarefas.js';
import { mostrarRepetir } from './repetir.js';
import * as custo from './custo.js';
import * as insumo from './insumos.js';
import * as avisosPush from './avisos.js';
import { ATIVIDADES } from './custoConta.js';
import * as equipe from './equipe.js';
import * as analise from './analise.js';
import { intervalo } from './analise.js';
import { MARCA } from './marca.js';
import * as promo from './promo.js';
import * as cadastro from './cadastro.js';
import * as rebanho from './rebanho.js';
import * as grupos from './grupos.js';
const { precoDe, emPromo, etiquetaPreco } = promo;

const PERFIS = { aldo: { nome: 'Aldo' }, livia: { nome: 'Lívia' } };
const CATEGORIAS = () => cadastro.opcoes('produto');

let pilha = [{ tela: 'inicio' }], carrinho = new Map(), periodo = 'hoje', periodoLucro = 'mes', quantos = 150, pendente = null, outroDia = '', ultimaVenda = null, clienteDaVenda = '', cestaAberta = false, tocado = '', formasVistas = new Set(), verAvisos = false;
const aqui = () => pilha[pilha.length - 1];

// ---------- Peças ----------
// O que se vende pode ser um produto do estoque ou um animal do sítio.
const coisa = (id) => app.E.produtos.get(id) || bicho(app.E.animais.get(id));
const bicho = (a) => a && { pid: a.aid, nome: a.nome, un: 'un', cat: 'outro', estoque: a.qtd * 1000, animal: true };
app.tirarDaCesta = (id) => carrinho.delete(id);
const aVenda = () => [...app.E.animais.values()].filter((a) => a.ativo !== false && a.qtd > 0 && !a.saiu).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const figura = (p) => fotoOk(p.foto) ? `<div class="figura"><img src="${p.foto}" alt=""></div>` : `<div class="figura cat-${categoria(p)}">${icone(categoria(p))}</div>`;
const nomeForma = (forma, maquina) => forma === 'cartao' && MAQUINAS[maquina] ? `Cartão ${MAQUINAS[maquina]}` : FORMAS[forma];
const todosProdutos = () => [...app.E.produtos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const produtosAtivos = () => todosProdutos().filter((p) => p.ativo !== false);
const clientesOrdenados = () => [...app.E.clientes.values()].filter((c) => !c.arquivado).sort((a, b) => (b.deve > 0) - (a.deve > 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
const rapidos = (titulo, itens) => blocos(titulo, itens).replace('class="blocos"', 'class="rapidos"');
const blocos = (titulo, itens) => `${titulo ? `<h2 class="titulo-grupo">${titulo}</h2>` : ''}<div class="blocos">${itens.map(([ic, nome, toque, extra]) => `<button ${toque}>${icone(ic)}<span>${nome}</span>${extra ? `<small>${extra}</small>` : ''}</button>`).join('')}</div>`;

// ---------- Atalhos de cada um (ficam no próprio celular) ----------
const toqueIr = (tela, id = '') => `data-a="ir" data-tela="${tela}" data-id="${id}"`;
const ATALHOS = {
  leite: ['leite', 'Tirei leite', 'data-a="produzir" data-id="leite"'], ovos: ['ovo', 'Colhi ovos', 'data-a="produzir" data-id="ovo"'],
  queijo: ['queijo', 'Fiz queijo', 'data-a="produzir" data-id="queijo"'], vacina: ['seringa', 'Dei remédio', toqueIr('vacina')],
  fiado: ['caderno', 'Recebi fiado', toqueIr('fiado')], gastei: ['mais', 'Gastei', toqueIr('despesa')], extrato: ['lucro', 'Extrato', toqueIr('extrato')],
  fecho: ['historico', 'Fechamento', toqueIr('fechamento')], contas: ['relogio', 'A pagar', toqueIr('contas')], compras: ['compras', 'Comprar', toqueIr('lista')], animais: ['sitio', 'Animais', toqueIr('animais')],
  tarefas: ['tarefa', 'Tarefas', toqueIr('tarefas')], estoque: ['caixa', 'Estoque', toqueIr('estoque')], encomendas: ['encomenda', 'Encomendas', toqueIr('encomendas')], historico: ['historico', 'Histórico', toqueIr('historico')],
};
const PADRAO = { aldo: ['leite', 'ovos', 'queijo', 'tarefas', 'vacina', 'gastei'], livia: ['queijo', 'fiado', 'gastei', 'extrato', 'encomendas', 'tarefas'] };
const fixados = {};
function meusAtalhos() {
  const p = app.perfil;
  if (!fixados[p]) { try { fixados[p] = JSON.parse(localStorage.getItem(`sitio-atalhos-${p}`))?.filter((k) => ATALHOS[k]); } catch { /* sem guardar */ } }
  return (fixados[p]?.length ? fixados[p] : PADRAO[p]).filter((k) => !['leite', 'ovos', 'queijo'].includes(k) || cadastro.temCategoria(k === 'ovos' ? 'ovo' : k));
}
const vendidos = () => { const m = new Map(); for (const v of app.E.vendas) for (const i of v.itens) m.set(i.pid, (m.get(i.pid) || 0) + 1); return m; };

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

function letraGrande(sim) {
  document.documentElement.classList.toggle('letra-grande', sim);
  if (!app.previa) try { localStorage.setItem('sitio-letra', sim ? '1' : ''); } catch { /* sem guardar */ }
}
try { if (localStorage.getItem('sitio-letra')) document.documentElement.classList.add('letra-grande'); } catch { /* sem guardar */ }

// ---------- Telas ----------
function atencao() {
  const linhas = [], urgentes = [];
  const soma = (lista) => reais(lista.reduce((s, c) => s + Math.max(0, c.deve), 0));
  const item = (ic, texto, quando, tela, urgente, id = '') => (urgente ? urgentes : linhas).push(`<button data-a="ir" data-tela="${tela}" data-id="${id}" class="${urgente ? 'alerta' : 'lembra'}">${icone(ic)}<span>${texto}<small>${quando}</small></span>${icone('seta')}</button>`);
  const devendo = prazoFiado.atrasados();
  if (devendo.length) item('caderno', `Cobrar fiado atrasado`, `${soma(devendo)} · ${esc(devendo.map((c) => c.nome).join(', '))}`, devendo.length === 1 ? 'cliente' : 'fiado', true, devendo.length === 1 ? devendo[0].cid : '');
  const hojeVence = [...app.E.clientes.values()].filter((c) => !devendo.includes(c) && emAberto(c).some((x) => x.vence === diaLocal()));
  if (hojeVence.length) item('caderno', 'Cobrar hoje', esc(hojeVence.map((c) => c.nome).join(', ')), hojeVence.length === 1 ? 'cliente' : 'fiado', true, hojeVence.length === 1 ? hojeVence[0].cid : '');
  for (const e of encomendas.abertas().filter((x) => diasAte(x.data) <= 1)) item('encomenda', `Entregar: ${esc(encomendas.nomeDe(e))}`, `${prazo(e.data)} · ${esc(encomendas.oQue(e))}`, 'encomendas', true);
  const semVacina = sitio.animais().filter((a) => paraDar(a).length);
  if (semVacina.length) item('seringa', 'Vacinas para dar', esc(semVacina.map((a) => a.nome).join(', ')), 'lembretes', false);
  for (const t of sitio.carencias()) item('leite', `${sitio.naoUsar(t)}: ${esc(t.aids.map((i) => app.E.animais.get(i)?.nome).join(', '))}`, `até ${dataBr(t.carencia)}`, 'lembretes', true);
  for (const l of sitio.lembretesAbertos().filter((x) => diasAte(x.data) <= 7).slice(0, 4)) item('seringa', esc(l.texto), prazo(l.data), 'lembretes', diasAte(l.data) <= 0);
  for (const t of tarefas.abertas().filter((x) => x.data ? diasAte(x.data) <= 0 || (x.prioridade === 'alta' && diasAte(x.data) <= 1) : x.prioridade === 'alta').slice(0, 3)) item('tarefa', esc(t.texto), `${t.data ? prazo(t.data) : 'Urgente'}${tarefas.falta(t).length ? ` · falta ${esc(tarefas.falta(t).join(', '))}` : ''}`, 'tarefas', t.prioridade === 'alta' || diasAte(t.data) < 0);
  for (const p of produtosAtivos().filter(estoqueCritico)) item('caixa', `Estoque muito baixo: ${esc(p.nome)}`, `tem ${quantia(p.estoque, p.un)}, o mínimo é ${quantia(p.minimo, p.un)}`, 'verProduto', true, p.pid);
  const acabando = produtosAtivos().filter((p) => estoqueBaixo(p) && !estoqueCritico(p));
  if (acabando.length) item('caixa', `${acabando.length} ${acabando.length === 1 ? 'produto acabando' : 'produtos acabando'}`, esc(acabando.slice(0, 3).map((p) => p.nome).join(', ')), 'estoque');
  for (const i of compras.acabando().slice(0, 3)) item('compras', `${esc(i.nome)} acabando`, compras.textoSobra(i), 'lista', false);
  const contas = [...app.E.aPagar.values()], perto = contas.filter((c) => c.vence && diasAte(c.vence) <= 3).sort((a, b) => a.vence.localeCompare(b.vence));
  if (perto.length) {
    item('moeda', perto.length ? `Conta: ${esc(perto[0].texto)}` : 'Contas a pagar', perto.length ? `${reais(perto[0].valor)} · ${prazo(perto[0].vence)}${contas.length > 1 ? ` · mais ${contas.length - 1}` : ''}` : reais(contas.reduce((s, c) => s + c.valor, 0)), 'contas', perto.some((c) => diasAte(c.vence) <= 0));
  }
  return {
    urgente: urgentes.length ? `<section class="alertas" aria-label="Urgente"><h2>Urgente <b>${urgentes.length}</b></h2>${urgentes.slice(0, verAvisos ? 99 : 3).join('')}${urgentes.length > 3 && !verAvisos ? `<button class="link" data-a="todosAvisos">Ver mais ${urgentes.length - 3}</button>` : ''}</section>` : '',
    lembretes: linhas.length ? `<details class="dias" ${verAvisos ? 'open' : ''}><summary>Próximos dias (${linhas.length})</summary><div class="lista icones">${linhas.join('')}</div></details>` : '',
  };
}

const PERIODOS = { hoje: 'Hoje', semana: '7 dias', mes: 'Este mês', passado: 'Mês passado' };
const aReceber = () => [...app.E.clientes.values()].reduce((s, c) => s + Math.max(0, c.deve), 0);
const aPagarTotal = () => [...app.E.aPagar.values()].reduce((s, c) => s + c.valor, 0);
const saldos = () => `<div class="duas"><button class="saldo" data-a="ir" data-tela="fiado"><span>A receber</span><b class="barato">${reais(aReceber())}</b></button>
  <button class="saldo" data-a="ir" data-tela="contas"><span>A pagar</span><b class="negativo">${reais(aPagarTotal())}</b></button></div>`;
const listaContas = () => [...app.E.aPagar.values()].sort((a, b) => (a.vence || '9').localeCompare(b.vence || '9'));
const botaoConta = (c) => `<button data-a="pagarConta" data-id="${c.id}"><span>${esc(c.texto)}<small>${c.vence ? `vence ${dataBr(c.vence)} (${prazo(c.vence)})` : dia(c.quando)} · toque para pagar</small></span><span class="valor">${reais(c.valor)}</span></button>`;
const FORMAS_EXTRATO = { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão', fiado: 'Fiado' };
function extratoDoPeriodo() {
  const [de, ate] = intervalo(periodo), dentro = (q) => { const t = Date.parse(q); return t >= de && t < ate; };
  // Venda fiada ainda não é dinheiro: aparece na lista, mas não soma em "Entrou".
  const fiados = app.E.vendas.filter((v) => v.dados.forma === 'fiado' && dentro(v.quando)).map((v) => ({ id: v.id, quando: v.quando, sentido: 'fiado', valor: v.dados.total - (v.dados.sinal || 0), forma: 'fiado' }));
  const todos = [...app.E.dinheiro.filter((m) => dentro(m.quando)), ...fiados];
  const porForma = Object.fromEntries(Object.keys(FORMAS_EXTRATO).map((f) => [f, todos.filter((m) => m.forma === f && m.sentido !== 'saiu').reduce((s, m) => s + m.valor, 0)]));
  const movs = todos.filter((m) => !formasVistas.size || formasVistas.has(m.forma)).sort((a, b) => b.quando.localeCompare(a.quando))
    .map((m) => { const l = banco.lancamentos.get(m.id); return { ...m, titulo: l?.tipo === 'venda' ? descrever(l)[0] : m.texto }; });
  const soma = (sentido) => movs.filter((m) => m.sentido === sentido).reduce((s, m) => s + m.valor, 0);
  return { movs, porForma, entrou: soma('entrou'), saiu: soma('saiu'), fiado: soma('fiado') };
}
const sinalDe = { entrou: '+', saiu: '−', fiado: '' };
const corDe = { entrou: 'barato', saiu: 'negativo', fiado: '' };

function inicioEquipe() {
  const minhas = tarefas.abertas().filter((t) => !t.data || diasAte(t.data) <= 0);
  return { titulo: `Olá, ${esc(autor())}`, corpo: `${cartaInstalar()}
    <h2 class="titulo-grupo">Suas tarefas de hoje</h2>${minhas.length ? `<div class="lista">${minhas.map(tarefas.linha).join('')}</div>` : '<p class="apoio">Nada para hoje.</p>'}
    ${podeTela('lembretes') ? sitio.lembretesAbertos().filter((l) => diasAte(l.data) <= 0).map(sitio.cartaLembrete).join('') : ''}
    ${[['vender', 'Vender'], ['fiado', 'Clientes e fiado'], ['estoque', 'Estoque'], ['encomendas', 'Encomendas'], ['areaSitio', 'Sítio']].filter(([t]) => podeTela(t)).map(([t, n]) => `<button class="botao" data-a="ir" data-tela="${t}">${n}</button>`).join('')}
    <button class="botao claro" data-a="ir" data-tela="tarefas">Todas as tarefas</button>
` };
}

const TELAS = {
  contas() {
    const contas = listaContas();
    return { titulo: 'A pagar', corpo: `<div class="carta"><span class="apoio">Total a pagar</span><span class="grande">${reais(aPagarTotal())}</span></div>
      <button class="botao" data-a="novaConta">Nova conta para pagar</button>
      ${contas.length ? `<div class="lista">${contas.map(botaoConta).join('')}</div>` : '<p class="apoio">Nenhuma conta em aberto.</p>'}` };
  },

  inicio() {
    if (!banco.admin()) return inicioEquipe();
    const hoje = resumo(app.E, ...intervalo('hoje')), avisos = atencao();
    return { titulo: `Olá, ${esc(autor())}`, corpo: `
      ${cartaInstalar()}${app.E.parecidos.slice(0, 1).map(cartaParecido).join('')}
      <button class="resumo" data-a="ir" data-tela="extrato"><span>Vendido hoje</span><strong>${reais(hoje.vendeu)}</strong><small>${hoje.numVendas} ${hoje.numVendas === 1 ? 'venda' : 'vendas'}</small></button>
      ${hojeDia.resumoDoDia()}
      ${avisos.urgente}
      <button class="botao claro" data-a="ir" data-tela="tarefas">Tarefas (${tarefas.abertas().length})</button>
      ${banco.temNuvem ? '<button class="botao claro" data-a="ir" data-tela="equipe">Cadastro de funcionários</button>' : ''}
      <div class="titulo-grupo"><h2>Atalhos</h2><button class="link" data-a="mudarAtalhos">Mudar</button></div>
      <div class="atalhos">${meusAtalhos().map((k) => { const [ic, nome, toque] = ATALHOS[k]; return `<button ${toque}>${icone(ic)}<span>${nome}</span></button>`; }).join('')}</div>
      ${avisos.lembretes}
      ${banco.demo ? '<button class="botao claro" data-a="demo" data-sim="">Sair da demonstração</button>' : ''}
      ${app.previa ? `<div class="carta"><p class="apoio">Prévia com dados de exemplo.</p><div class="duas">${Object.entries(PERFIS).map(([k, x]) => `<button class="botao ${k === app.perfil ? '' : 'claro'}" data-a="verComo" data-id="${k}">App ${k === 'aldo' ? 'do' : 'da'} ${x.nome}</button>`).join('')}</div></div>` : ''}` };
  },

  areaLoja() {
    const mes = resumo(app.E, ...intervalo('mes')), baixos = produtosAtivos().filter(estoqueBaixo).length;
    const pedidos = encomendas.abertas().length, promos = produtosAtivos().filter(emPromo).length;
    const devem = [...app.E.clientes.values()].filter((c) => c.deve > 0).sort((a, b) => b.deve - a.deve);
    const quemDeve = devem.length ? `<h2 class="titulo-grupo">Quem está devendo</h2><div class="lista devendo">${devem.slice(0, 3).map((c) => `<button data-a="ir" data-tela="cliente" data-id="${c.cid}" data-segurar="cliente:${c.cid}"><span>${esc(c.nome)}</span><span class="valor negativo">${reais(c.deve)}</span></button>`).join('')}${devem.length > 3 ? `<button data-a="ir" data-tela="fiado"><span>Ver todos (${devem.length})</span></button>` : ''}</div>` : '';
    const feitos = produtosAtivos().filter((p) => p.faz).map((p) => ['outro', `Fiz ${esc(p.nome)}`, `data-a="produzir" data-id="${p.pid}"`]);
    const producao = !banco.pode('producao') ? '' : rapidos('Anotar produção', [
      ...(cadastro.temCategoria('queijo') ? [['queijo', 'Fiz queijo', 'data-a="produzir" data-id="queijo"']] : []),
      ...feitos, ['mais', 'Mais', 'data-a="novaProducao"']])
      + `<button class="link" data-a="ir" data-tela="producao">O que foi produzido</button>`;
    return { titulo: 'Loja', corpo: saldos()
      + producao
      + blocos('Pedidos e ofertas', [
        ['encomenda', 'Encomendas', 'data-a="ir" data-tela="encomendas"', pedidos ? `${pedidos}` : ''], ['oferta', 'Promoção', 'data-a="ir" data-tela="promocoes"', promos ? `${promos}` : ''], ['loja', 'Oferta do dia', 'data-a="ofertaZap"'], ['encomenda', 'Entregas de hoje', 'data-a="ir" data-tela="entregas"'], ['clientes', 'Avisar quem compra', 'data-a="ir" data-tela="avisar"'], ['mais', 'Link de pedido', 'data-a="ir" data-tela="linkPedido"']])
      + blocos('Clientes', [['clientes', 'Clientes e fiado', 'data-a="ir" data-tela="fiado"', `${app.E.clientes.size || ''}`]])
      + quemDeve
      + blocos('Produtos', [
        ['caixa', 'Estoque', 'data-a="ir" data-tela="estoque"', baixos ? `${baixos} acabando` : ''], ['loja', 'Fornecedores', 'data-a="ir" data-tela="fornecedores"'], ['mais', 'Cadastro da loja', 'data-a="ir" data-tela="cadastro"']])
      + blocos('Dinheiro', [
        ['moeda', 'Extrato', 'data-a="ir" data-tela="extrato"'], ['lucro', 'Lucro', 'data-a="ir" data-tela="dinheiro"', reais(mes.lucro)],
        ['mais', 'Gastei', 'data-a="ir" data-tela="despesa" data-id="loja"'], ['moeda', 'Retirada', 'data-a="ir" data-tela="retirada"'], ['relogio', 'Fechamento do mês', 'data-a="ir" data-tela="fechamento"']])
      + dobra('valeAPena', '<span>Vale a pena?<small>Margem, custos e melhores clientes</small></span>', blocos('', [
        ['margem', 'Margem', 'data-a="ir" data-tela="margens"'], ['grafico', 'Custo de produção', 'data-a="ir" data-tela="custo"'], ['caixa', 'Insumos', 'data-a="ir" data-tela="insumos" data-id="loja"'], ['grafico', 'Produzir ou comprar', 'data-a="ir" data-tela="valer"'],
        ['moeda', 'Quanto pagar', 'data-a="ir" data-tela="calc"'], ['clientes', 'Melhores clientes', 'data-a="ir" data-tela="clientes"']])) };
  },

  areaSitio() {
    const bichos = [...app.E.animais.values()].filter((a) => a.ativo !== false && !a.saiu).reduce((s, a) => s + (a.lote ? a.qtd : 1), 0);
    const avisos = sitio.lembretesAbertos().length;
    const mes = resumo(app.E, ...intervalo('mes')), [de] = intervalo('mes');
    const feito = (cat) => app.E.producoes.filter((x) => Date.parse(x.quando) >= de && categoria(app.E.produtos.get(x.pid) || {}) === cat).reduce((t, x) => t + x.qtd, 0);
return { titulo: 'Sítio', corpo: sitio.abas('areaSitio', { areaSitio: 'Sítio', tarefas: 'Tarefas' }) + rapidos('Anotar colheita',
      // O sítio tira e colhe; quem prepara para vender é a loja.
      [['leite', 'Tirei leite'], ['ovo', 'Colhi ovos'], ['horta', 'Colhi na horta']].filter(([c]) => cadastro.temCategoria(c)).map(([c, nome]) => [c, nome, `data-a="produzir" data-id="${c}"`])
        .concat(produtosAtivos().filter((p) => p.colhe).map((p) => ['horta', `Colhi ${esc(p.nome)}`, `data-a="produzir" data-id="${p.pid}"`]),
          banco.pode('producao') || banco.pode('animais') ? [['mais', 'Mais', 'data-a="novaProducao" data-id="sitio"']] : []))
      + sitio.anotadoHoje()
      + blocos('Animais', [
        ['leite', 'Vacas de leite', 'data-a="ir" data-tela="ordenha"'],
        ['sitio', 'Animais', 'data-a="ir" data-tela="animais"', `${bichos}`],
        ['seringa', 'Remédio', 'data-a="ir" data-tela="vacina"'],
        ['sino', 'Vacinas e avisos', 'data-a="ir" data-tela="lembretes"', avisos ? `${avisos}` : ''], ['mais', 'Cadastro do sítio', 'data-a="ir" data-tela="cadastroSitio"']])
      + `<h2 class="titulo-grupo">Este mês no sítio</h2><button class="mes" data-a="ir" data-tela="producao">
        ${[['Leite', quantia(feito('leite'), 'L')], ['Ovos', quantia(feito('ovo'), 'dz')], ['Horta', `${app.E.producoes.filter((x) => Date.parse(x.quando) >= de && categoria(app.E.produtos.get(x.pid) || {}) === 'horta').length} colheitas`], ...(banco.pode('dinheiro') ? [['Gastos', reais(mes.despesasSitio)]] : [])].map(([n, v]) => `<span><small>${n}</small><b>${v}</b></span>`).join('')}</button>${banco.pode('dinheiro') ? '<button class="link" data-a="ir" data-tela="extrato">Ver os gastos</button>' : ''}`
      + blocos('Controle', [
        ['grafico', 'Custo de produção', 'data-a="ir" data-tela="custo"'], ['caixa', 'Insumos', 'data-a="ir" data-tela="insumos" data-id="sitio"'],
        ['compras', 'Compras', 'data-a="ir" data-tela="lista"', `${[...app.E.itens.values()].filter((i) => i.quer > 0 && i.ativo !== false).length || ''}`],
        ['mais', 'Gastei', 'data-a="ir" data-tela="despesa" data-id="sitio"']]) };
  },

  vender() {
    const mais = vendidos();
    const lista = produtosAtivos().filter((p) => p.preco > 0).sort((a, b) => (mais.get(b.pid) || 0) - (mais.get(a.pid) || 0));
    const cats = Object.entries(CATEGORIAS()).filter(([k]) => lista.some((p) => categoria(p) === k));
    const aba = (k, nome, ic) => `<button type="button" data-a="filtrar" data-chave="vender" data-id="${k}" class="${(app.filtro.vender || '') === k ? 'ativo' : ''}">${icone(ic)}<span>${nome}</span></button>`;
    // Os 6 que mais saem aparecem em "Mais vendidos" e também na categoria deles.
    const top = lista.filter((p) => mais.get(p.pid)).slice(0, 6);
    const secao = (nome, itens) => `<section data-grupo><h2 class="titulo-grupo">${esc(nome)}</h2><div class="produtos">${itens.map((p) => cartao(p)).join('')}</div></section>`;
    const ranking = () => `<section data-grupo class="ranking"><h2>${icone('trofeu')}Mais vendidos</h2><div class="produtos">${top.map((p, n) => cartao(p, n + 1)).join('')}</div></section>`;
    const cartao = (p, posto) => {
      const no = carrinho.get(p.pid);
      return `<div class="produto ${no ? 'no-carrinho' : ''} ${emPromo(p) ? 'em-promo' : ''} ${posto ? `posto-${posto}` : ''}" data-id="${p.pid}" ${achavel('vender', p.nome, posto ? 'top' : categoria(p))}${posto ? ' data-repetido' : ''}>${posto ? `<i class="posto" aria-label="${posto}º mais vendido">${posto}º</i>` : ''}
        <button class="tocar" data-a="por" data-id="${p.pid}">${figura(p)}<b>${esc(p.nome)}</b><span class="preco">${etiquetaPreco(p)}</span><span class="${p.estoque <= 0 ? 'baixo' : ''}">Tem ${quantia(p.estoque, p.un)}</span></button>
        ${no ? `<div class="passo"><button data-a="menos" data-id="${p.pid}" aria-label="Tirar ${esc(p.nome)}">−</button><b class="conta">${quantia(no.qtd, p.un === 'kg' ? 'kg' : '').trim()}</b><button data-a="${p.un === 'kg' ? 'mudarItem' : 'mais'}" data-id="${p.pid}" aria-label="Mais ${esc(p.nome)}">+</button></div>` : ''}</div>`;
    };
    const bichos = aVenda();
    if (!lista.length && !bichos.length) return { titulo: 'Vender', corpo: vazio('queijo', 'Cadastre o primeiro produto para começar a vender.', 'Cadastrar produto', 'produto') };
    const u = ultimaVenda && !carrinho.size ? ultimaVenda.filter((i) => !app.E.anulados.has(i)).map((i) => banco.lancamentos.get(i)).filter(Boolean) : [];
    const ids = u.map((x) => x.id).join();
    return { titulo: 'Vender', carrinho: true, corpo: `${u.length ? `<div class="carta"><div class="linha"><span>Última venda</span><b>${reais(u.reduce((s, x) => s + x.dados.total, 0))}</b></div><button class="botao claro" data-a="comprovante" data-id="${ids}">Mandar comprovante</button><button class="link perigo" data-a="cancelar" data-id="${ids}">Anotei errado</button></div>` : ''}${busca('vender', 'Procurar produto')}<div class="categorias">${aba('', 'Todos', 'caixa')}${top.length ? aba('top', 'Mais vendidos', 'trofeu') : ''}${cats.map(([k, nome]) => aba(k, nome, k === 'derivado' ? 'outro' : k)).join('')}${bichos.length ? aba('animal', 'Animais', 'sitio') : ''}<button type="button" class="mais-um" data-a="ir" data-tela="produto">${icone('mais')}<span>Novo produto</span></button><button type="button" class="mais-um" data-a="novaCategoria" data-id="produto">${icone('mais')}<span>Categoria</span></button></div>${top.length ? ranking() : ''}${cats.map(([k, nome]) => secao(nome, lista.filter((p) => categoria(p) === k))).join('')}${bichos.length ? `<section data-grupo><h2 class="titulo-grupo">Animais do sítio</h2><div class="lista">${bichos.map((a) => `<button data-a="venderAnimal" data-id="${a.aid}" ${achavel('vender', a.nome, 'animal')} class="${carrinho.has(a.aid) ? 'marcado' : ''}"><span>${esc(a.nome)}</span><span class="valor">${a.lote ? `tem ${a.qtd}` : '+'}</span></button>`).join('')}</div></section>` : ''}${nada('vender')}` };
  },

  estoque() {
    const lista = produtosAtivos(), parados = todosProdutos().filter((p) => p.ativo === false && !p.apagado);
    const bloco = (titulo, itens) => itens.length ? `<section data-grupo><h2 class="titulo-grupo">${esc(titulo)}</h2><div class="lista">${itens.map((p) => `<button data-a="ir" data-tela="verProduto" data-id="${p.pid}" data-segurar="produto:${p.pid}" ${achavel('estoque', p.nome, `${categoria(p)}${estoqueBaixo(p) ? ' acabando' : ''}`)}>
      <span>${esc(p.nome)}<small>Na loja · ${origemDe(p)}${p.preco ? ` · ${reais(p.preco)} / ${p.un}` : ''}</small></span>
      <span class="valor ${estoqueBaixo(p) ? 'negativo' : ''}">${quantia(p.estoque, p.un)}</span></button>`).join('')}</div></section>` : '';
    return { titulo: 'Estoque', corpo: `
      <div class="duas"><button class="botao" data-a="chegou">Chegou mercadoria</button><button class="botao claro" data-a="ir" data-tela="produto">Novo produto</button></div>
      ${lista.length ? `${busca('estoque', 'Procurar produto')}${filtros('estoque', { '': 'Todos', acabando: 'Acabando', ...CATEGORIAS() })}` : '<p class="apoio">Nenhum produto ainda.</p>'}
      ${Object.entries(CATEGORIAS()).map(([k, nome]) => bloco(nome, lista.filter((p) => (CATEGORIAS()[categoria(p)] ? categoria(p) : 'outro') === k))).join('')}${nada('estoque')}
      ${parados.length ? `<h2>Arquivados</h2><div class="lista">${parados.map((p) => `<button data-a="voltarVender" data-id="${p.pid}"><span>${esc(p.nome)}</span><span class="valor">Voltar a vender</span></button>`).join('')}</div>` : ''}` };
  },

  verProduto({ id }) {
    const p = app.E.produtos.get(id);
    return { titulo: esc(p.nome), corpo: `
      <div class="carta"><span class="apoio">Tem na loja</span><span class="grande ${estoqueBaixo(p) ? 'negativo' : ''}">${quantia(p.estoque, p.un)}</span>
        ${estoqueBaixo(p) ? '<p class="negativo">Estoque baixo</p>' : ''}
        <button class="botao claro" data-a="mudarMinimo" data-id="${id}">${p.minimo ? `Mínimo: ${quantia(p.minimo, p.un)} · mudar` : 'Pôr estoque mínimo'}</button>
        ${p.estoque < 0 ? '<p>Saiu mais do que estava anotado. Conte e corrija abaixo.</p>' : ''}
        <div class="linha"><span>Vende por</span><b>${etiquetaPreco(p)}</b></div>
        <div class="linha"><span>Custa</span><b>${p.custo == null ? 'não informado' : `${reais(p.custo)} / ${p.un}`}</b></div>
        ${p.custo == null ? '' : `<div class="linha"><span>Ganha</span><b>${reais(precoDe(p) - p.custo)} / ${p.un}</b></div>`}</div>
      ${p.origem === 'sitio' ? caminho(p) : ''}
      <button class="botao" data-a="ir" data-tela="entrada" data-id="${id}">Chegou mais</button>
      <button class="botao claro" data-a="usei" data-id="${id}">Usei em casa</button>
      <div class="duas"><button class="botao claro" data-a="contar" data-id="${id}">Contei agora</button><button class="botao claro" data-a="perdeu" data-id="${id}">Estragou</button></div>
      <button class="botao claro" data-a="promover" data-id="${id}">${emPromo(p) ? 'Mudar a promoção' : 'Pôr em promoção'}</button>
      <button class="botao claro" data-a="ir" data-tela="produto" data-id="${id}">Mudar preço ou dados</button>` };
  },

  produto({ id }) {
    const p = app.E.produtos.get(id) || { un: 'un', cat: 'queijo', origem: 'sitio' };
    return { titulo: id ? 'Mudar produto' : 'Novo produto', formulario: true, corpo: `<form data-f="produto">
      ${campo('Nome', 'nome', `required maxlength="40" value="${esc(p.nome)}" placeholder="Ex.: Queijo minas"`)}
      ${escolha('Categoria', fichas('cat', [...Object.entries(CATEGORIAS()), ['nova', '+ Adicionar']], CATEGORIAS()[categoria(p)] ? categoria(p) : 'outro'))}
      <div data-so="cat" hidden>${campo('Nome da categoria', 'catNova', 'maxlength="30" placeholder="Ex.: Mel, Hortaliças"')}</div>
      ${campoFoto()}
      ${grupo('De onde vem', fichas('origem', { sitio: 'Do nosso sítio', fora: 'Comprado de fora' }, p.origem))}
      <div data-so="origem" ${p.origem === 'fora' ? '' : 'hidden'}>${escolha('Fornecedor', fichas('fid', [...compras.lojas().map((l) => [l.fid, l.nome]), ['novo', '+ Adicionar']], p.fid || ''))}
        <div data-so="fid" hidden>${campo('Nome do fornecedor', 'fnome', 'maxlength="40"')}${campo('WhatsApp com DDD (se tiver)', 'ftel', 'type="tel" maxlength="20"')}</div></div>
      ${grupo('Vende por', fichas('un', UNIDADES, p.un))}
      ${campo('Preço de venda (R$)', 'preco', `${num} value="${p.preco ? emTexto(p.preco, 100, 2) : ''}"`, 'Deixe vazio se é só para casa.')}
      ${campo('Quanto custa para vocês (R$)', 'custo', `${num} value="${p.base == null ? (p.custo == null ? '' : emTexto(Math.round(p.custo), 100, 2)) : emTexto(Math.round(p.base), 100, 2)}"`, 'Sem isso, o lucro não sai certo. Pode preencher depois.')}
      ${id ? '' : campo('Quantos tem agora', 'estoque', 'inputmode="decimal" placeholder="0"')}
      ${campo('Estoque mínimo (avisa abaixo disso)', 'minimo', `inputmode="decimal" placeholder="0" value="${p.minimo ? emTexto(p.minimo, 1000, 0) : ''}"`)}
      <button class="botao">Salvar</button>
      ${id && banco.pode('dinheiro') ? `<button type="button" class="botao claro" data-a="ir" data-tela="receita" data-id="${id}">Receita e custos</button>` : ''}
      ${id && banco.pode('arquivar') ? '<button type="button" class="botao perigo" data-a="tirarProduto" data-id="' + id + '">Arquivar</button>' : ''}${id ? '<button type="button" class="link perigo" data-a="excluirProduto" data-id="' + id + '">Excluir o produto</button>' : ''}</form>` };
  },

  entrada({ id }) {
    const p = app.E.produtos.get(id), sitio = p.origem === 'sitio';
    return { titulo: `Chegou: ${esc(p.nome)}`, formulario: true, corpo: `<form data-f="entrada">
      ${campo(`Quantos chegaram (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required placeholder="0"')}
      ${grupo('De onde veio', fichas('origem', { sitio: 'Do nosso sítio', compra: 'Comprei' }, sitio ? 'sitio' : 'compra'))}
      <div data-so="compra" ${sitio ? 'hidden' : ''} style="display:grid;gap:14px">
        ${campo('Quanto pagou no total (R$)', 'valor', num)}
        ${campo('De quem comprou', 'fornecedor', `maxlength="40" list="fornecedores" value="${esc(ultimoFornecedor(id) || app.E.lojas.get(p.fid)?.nome || '')}"`)}<datalist id="fornecedores">${compras.lojas().map((l) => `<option value="${esc(l.nome)}">`).join('')}</datalist>
        ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão', depois: 'Pagar depois' }, 'dinheiro'))}
        <div data-so="vence" hidden>${campo('Vence quando?', 'vence', 'type="date"')}</div>
      </div>
      <button class="botao">Salvar</button></form>` };
  },

  dinheiro() {
    const r = resumo(app.E, ...intervalo(periodoLucro));
    const maior = r.ranking[0]?.valor || 1;
    const formas = Object.entries(r.formas).sort((a, b) => b[1] - a[1]);
    return { titulo: 'Lucro', corpo: `
      ${fichas('periodoLucro', PERIODOS, periodoLucro)}
      <div class="carta"><h2>Lucro da loja</h2><span class="grande ${r.lucro < 0 ? 'negativo' : ''}">${reais(r.lucro)}</span>
        ${r.margem == null ? '' : `<span class="apoio">De cada R$ 100 vendidos, sobram ${reais(Math.round(r.margem * 10000))}</span>`}
        <div class="linha"><span>Vendeu (com fiado)</span><span>${reais(r.vendeu - r.vendeuAnimais)}</span></div>
        <div class="linha"><span>Custo dos produtos</span><span>− ${reais(r.custo)}</span></div>
        ${r.perdas ? `<div class="linha"><span>Estragou</span><span>− ${reais(r.perdas)}</span></div>` : ''}
        ${r.taxas ? `<div class="linha"><span>Taxas da maquininha</span><span>− ${reais(r.taxas)}</span></div>` : ''}
        <div class="linha"><span>Despesas da loja</span><span>${r.despesasLoja ? '− ' : ''}${reais(r.despesasLoja)}</span></div>
        ${r.semCusto.size ? `<p class="erro-caixa carta">O lucro está maior que o real. Falta o custo de: ${[...r.semCusto].map((p) => esc(app.E.produtos.get(p)?.nome || 'produto')).join(', ')}.</p>` : ''}</div>
      <div class="carta"><h2>Dinheiro que andou</h2>
        <div class="linha"><b>Entrou</b><b>${reais(r.entrou)}</b></div>
        ${formas.map(([k, v]) => `<div class="linha apoio"><span>${nomeForma(...k.split(':'))}</span><span>${reais(v)}</span></div>`).join('')}
        <div class="linha"><b>Saiu</b><b>${reais(r.saiu)}</b></div>
        ${r.retiradas ? `<div class="linha apoio"><span>Retiradas pessoais (fora do lucro)</span><span>${reais(r.retiradas)}</span></div>` : ''}
        ${r.animais || r.vendeuAnimais ? `<div class="linha apoio"><span>Venda de animais (fora do lucro da loja)</span><span>${reais((r.animais || 0) + r.vendeuAnimais)}</span></div>` : ''}
        ${r.despesasSitio ? `<div class="linha apoio"><span>Despesas do sítio</span><span>${reais(r.despesasSitio)}</span></div>` : ''}</div>
      ${r.ranking.length ? `<div class="carta"><h2>O que mais vende</h2>${r.ranking.slice(0, 8).map((x) => { const p = app.E.produtos.get(x.pid); return `<div>
        <div class="linha"><span>${esc(p?.nome || 'Produto')}</span><b>${reais(x.valor)}</b></div>
        <div class="linha apoio"><span>${quantia(x.qtd, p?.un || '')}</span><span>${x.custoCompleto ? `ganhou ${reais(x.valor - x.custo)}` : 'sem custo'}</span></div>
        <div class="barra"><i style="width:${Math.max(3, (x.valor / maior) * 100)}%"></i></div></div>`; }).join('')}</div>` : ''}` };
  },

  extrato() {
    const { movs, porForma, entrou, saiu, fiado } = extratoDoPeriodo();
    return { titulo: 'Extrato', corpo: `
      ${fichas('periodo', PERIODOS, periodo)}
      <p class="apoio">Toque para escolher. Pode marcar mais de um.</p>
      <div class="formas">${Object.entries(FORMAS_EXTRATO).map(([k, nome]) => `<button data-a="verForma" data-id="${k}" aria-pressed="${formasVistas.has(k)}" class="${formasVistas.has(k) ? 'ativo' : ''}"><span>${nome}</span><b>${reais(porForma[k])}</b></button>`).join('')}</div>
      <div class="carta"><div class="linha"><span>Entrou de verdade</span><b class="barato">${reais(entrou)}</b></div>
        <div class="linha"><span>Vendido no fiado</span><b>${reais(fiado)}</b></div>
        <div class="linha"><span>Saiu</span><b class="negativo">${reais(saiu)}</b></div>
        <div class="linha"><b>${entrou < saiu ? 'Faltou' : 'Sobrou'}</b><b>${reais(Math.abs(entrou - saiu))}</b></div></div>
      ${movs.length ? `${filtros('extrato', { '': 'Tudo', entrou: 'Entrou', saiu: 'Saiu' })}
      <div class="lista">${movs.map((m) => `<button data-a="ver" data-id="${m.id}" data-segurar="lanc:${m.id}" ${achavel('extrato', '', m.sentido)}><span>${esc(m.titulo)}<small>${dia(m.quando)} · ${m.sentido === 'fiado' ? 'Fiado' : nomeForma(m.forma, m.maquina)}</small></span><span class="valor ${corDe[m.sentido]}">${sinalDe[m.sentido]} ${reais(m.valor)}</span></button>`).join('')}</div>${nada('extrato')}
      <button class="botao claro" data-a="mandarExtrato">Mandar extrato</button>` : '<p class="apoio">Nada neste período.</p>'}
      ${saldos()}` };
  },

  despesa({ id }) {
    return { titulo: 'Gastei', formulario: true, corpo: `<form data-f="despesa">
      ${campo('Com o que gastou', 'descricao', 'required maxlength="60" placeholder="Ex.: ração, embalagem, luz"')}
      ${campo('Quanto (R$)', 'valor', `${num} required`)}
      ${grupo('Foi para', fichas('area', { loja: 'A loja', sitio: 'O sítio' }, id || (app.perfil === 'aldo' ? 'sitio' : 'loja')))}
      <div data-so="atividade" ${(id || (app.perfil === 'aldo' ? 'sitio' : 'loja')) === 'sitio' ? '' : 'hidden'}>${grupo('Gasto de quê?', fichas('atividade', { '': 'O app decide', ...ATIVIDADES }, ''))}</div>
      <label class="opcao"><input type="checkbox" data-abre="extra"> Outro dia ou compra grande</label>
      <div data-so="extra" hidden>${campo('Dia', 'dia', `type="date" value="${diaLocal()}" max="${diaLocal()}"`)}
        ${grupo('Vale por quanto tempo?', fichas('meses', { '': 'Só este mês', 12: '1 ano', 24: '2 anos', 60: '5 anos' }, ''))}
        <p class="apoio">Construção, animal comprado ou máquina: escolha os anos.</p></div>
      ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'dinheiro'))}
      <button class="botao">Salvar</button></form>` };
  },

  retirada() {
    return { titulo: 'Retirada', formulario: true, corpo: `<form data-f="retirada">
      <p class="apoio">Dinheiro tirado para uso pessoal.</p>
      ${campo('Quanto (R$)', 'valor', `${num} required`)}
      ${escolha('Categoria (se quiser)', fichas('motivo', [['', 'Sem categoria'], ...cadastro.lista('motivo').map((x) => [x, x]), ['novo', '+ Adicionar']], ''))}
      <div data-so="motivo" hidden>${campo('Nova categoria', 'novoMotivo', 'maxlength="30"')}</div>
      ${campo('O que foi ou para onde (se quiser)', 'obs', 'maxlength="60" placeholder="Ex.: lanche, para o João"')}
      ${campo('Dia', 'dia', `type="date" required value="${diaLocal()}" max="${diaLocal()}"`)}
      ${grupo('Saiu como', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'dinheiro'))}
      <button class="botao">Salvar</button></form>` };
  },

  historico() {
    const AREA = { encomenda: 'vendas', venda: 'vendas', recebimento: 'vendas', despesa: 'dinheiro', retirada: 'dinheiro', pagamento: 'dinheiro', conta: 'dinheiro', producao: 'sitio', entrada: 'loja', ajuste: 'loja', produto: 'loja', cliente: 'vendas', animal: 'sitio', animal_mov: 'sitio', tratamento: 'sitio', lembrete: 'sitio', loja: 'compras', item: 'compras', preco: 'compras' };
    const todos = app.E.historico.filter((l) => !['anula', 'distintas', 'loja', 'item', 'preco', 'lembrete', 'tarefa', 'custos', 'config'].includes(l.tipo)).reverse();
    let ultimo = '';
    const linhas = todos.slice(0, quantos).map((l) => { const [t, v] = descrever(l); const no = app.E.anulados.has(l.id), d = dia(l.criado_em);
      const titulo = d === ultimo ? '' : `${ultimo ? '</div></div>' : ''}<div data-grupo><h3 data-dia>${d}</h3><div class="lista">`; ultimo = d;
      return `${titulo}<button data-a="ver" data-id="${l.id}" data-segurar="lanc:${l.id}" ${achavel('historico', `${t} ${quem(l.autor)}`, AREA[l.tipo] || '')}><span class="${no ? 'riscado' : ''}">${esc(t)}<small>${esc(quem(l.autor))} · ${hora(l.criado_em)}${no ? ' · cancelado' : ''}</small></span><span class="valor ${no ? 'riscado' : ''}">${v}</span></button>`; }).join('');
    return { titulo: 'Histórico', corpo: todos.length ? `${busca('historico', 'Procurar')}${filtros('historico', { '': 'Tudo', vendas: 'Vendas', dinheiro: 'Gastos', loja: 'Estoque', sitio: 'Sítio' })}${linhas}${ultimo ? '</div></div>' : ''}${nada('historico')}
      ${todos.length > quantos ? '<button class="botao claro" data-a="verMais">Ver mais antigos</button>' : ''}` : vazio('relogio', 'Nada lançado ainda.') };
  },

  ajustes() {
    const s = banco.situacao, n = banco.pendentes();
    return { titulo: 'Ajustes', corpo: `<h2 class="titulo-grupo">Ajustes</h2>
      ${banco.pode('dinheiro') ? `<button class="botao claro" data-a="leitePorVaca" aria-pressed="${!!app.E.config.leitePorVaca}">Leite por vaca: ${app.E.config.leitePorVaca ? 'ligado' : 'desligado'}</button>` : ''}
      ${banco.demo ? '' : `<div class="carta"><h2>${!banco.temNuvem ? 'Modo teste' : n ? `${n} esperando para enviar` : 'Tudo salvo na nuvem'}</h2>
        <p>${s.soMemoria ? 'Aqui na prévia nada fica guardado: ao fechar, some tudo.' : !banco.temNuvem ? 'Tudo fica só neste aparelho. A nuvem ainda não foi ligada.' : n ? 'Está guardado neste celular. Vai sozinho quando tiver internet com o app aberto.' : 'O outro celular já pode receber.'}</p>
        ${s.erro && s.erro !== 'internet' ? `<p class="negativo">A nuvem recusou o envio (${esc(s.erro)}). Nada foi perdido.</p>` : ''}</div>`}
      ${banco.recusados() ? `<p class="negativo">${banco.recusados()} lançamento(s) sem permissão não foram enviados.</p>` : ''}
      ${banco.temNuvem ? `<button class="botao" data-a="sincronizar">Enviar agora</button><button class="botao claro" data-a="sairApp">Sair deste login</button>` : ''}
      <button class="botao claro" data-a="letraMaior">Letra grande: ligar ou desligar</button>
      ${app.previa || banco.demo || !banco.admin() ? '' : `<button class="botao claro" data-a="copia">Guardar uma cópia de tudo</button>
      <label class="campo">Trazer uma cópia guardada<input type="file" accept=".json,application/json" data-a="restaurar"></label>`}` };
  },
};

// Do sítio até a venda, no mês.
// De onde veio o que está na loja.
const origemDe = (p) => p.origem !== 'sitio' ? 'comprado' : ['queijo', 'derivado'].includes(categoria(p)) || p.faz ? 'feito aqui' : 'veio do sítio';
function caminho(p) {
  const [de, ate] = intervalo('mes'), no = (q) => { const t = Date.parse(q); return t >= de && t < ate; };
  const soma = (lista) => lista.reduce((s, x) => s + x, 0);
  const passos = [
    [origemDe(p) === 'feito aqui' ? 'Feito na loja' : 'Veio do sítio', soma(app.E.producoes.filter((x) => x.pid === p.pid && no(x.quando)).map((x) => x.qtd))],
    ['Virou queijo ou derivado', soma(app.E.producoes.filter((x) => x.usoPid === p.pid && no(x.quando)).map((x) => x.usoQtd || 0))],
    ['Usado em casa', soma(app.E.historico.filter((l) => l.tipo === 'ajuste' && l.dados.pid === p.pid && l.dados.motivo === 'casa' && !app.E.anulados.has(l.id) && no(quandoFoi(l))).map((l) => -l.dados.delta))],
    ['Estragou', soma(app.E.perdas.filter((x) => x.pid === p.pid && no(x.quando)).map((x) => x.qtd))],
    ['Vendido', soma(app.E.vendas.filter((v) => no(v.quando)).flatMap((v) => v.itens).filter((i) => i.pid === p.pid).map((i) => i.qtd))],
  ];
  return `<div class="carta"><h2>Caminho neste mês</h2>${passos.map(([n, q]) => `<div class="linha"><span>${n}</span><b>${quantia(q, p.un)}</b></div>`).join('')}</div>`;
}

const situacaoCliente = (c) => c.deve > 0 ? reais(c.deve) : c.deve < 0 ? `crédito ${reais(-c.deve)}` : 'em dia';
const ultimoFornecedor = (pid) => [...app.E.historico].reverse().find((l) => l.tipo === 'entrada' && l.dados.pid === pid && l.dados.fornecedor)?.dados.fornecedor || '';
const nomeCliente = (cid) => app.E.clientes.get(cid)?.nome || 'cliente';
const textoItens = (d) => d.itens.map((i) => `${quantia(i.qtd, coisa(i.pid)?.un || '')} ${coisa(i.pid)?.nome || 'produto'}`).concat(d.obs || []).join(', ');

function cartaParecido({ antes, depois }) {
  if (depois.tipo === 'animal_mov') return `<div class="carta aviso"><h2>É o mesmo lançamento?</h2>
    <p>${esc(quem(antes.autor))} e ${esc(quem(depois.autor))} anotaram: <b>${esc(descrever(depois)[0])} (${Math.abs(depois.dados.delta)})</b></p>
    <div class="duas"><button class="botao" data-a="mesma" data-id="${depois.id}">É o mesmo</button><button class="botao claro" data-a="saoDuas" data-id="${antes.id}" data-outra="${depois.id}">São dois</button></div></div>`;
  const venda = depois.tipo === 'venda';
  return `<div class="carta aviso"><h2>${venda ? 'É a mesma venda?' : 'É o mesmo pagamento?'}</h2>
    <p>${esc(quem(antes.autor))} lançou às ${hora(antes.criado_em)} e ${esc(quem(depois.autor))} às ${hora(depois.criado_em)}: <b>${venda ? esc(textoItens(depois.dados)) : esc(nomeCliente(depois.dados.cid))}, ${reais(venda ? depois.dados.total : depois.dados.valor)}</b></p>
    <div class="duas"><button class="botao" data-a="mesma" data-id="${depois.id}">É a mesma</button><button class="botao claro" data-a="saoDuas" data-id="${antes.id}" data-outra="${depois.id}">São duas</button></div></div>`;
}

function descrever(l) {
  const d = l.dados, p = app.E.produtos.get(d.pid);
  switch (l.tipo) {
    case 'venda': return [`Venda${d.cid ? ` para ${nomeCliente(d.cid)}` : ''}: ${textoItens(d)}`, reais(d.total)];
    case 'recebimento': return [`${nomeCliente(d.cid)} pagou`, reais(d.valor)];
    case 'entrada': return [`Chegou ${quantia(d.qtd, p?.un || '')} ${p?.nome || ''}`, d.origem === 'compra' ? `− ${reais(d.valor)}` : ''];
    case 'despesa': return [`Despesa: ${d.descricao}`, `− ${reais(d.valor)}`];
    case 'retirada': return [`Retirada: ${d.motivo || 'sem categoria'}${d.obs ? ` (${d.obs})` : ''}`, `− ${reais(d.valor)}`];
    case 'ajuste': return [`${{ perda: 'Estragou', casa: 'Usado em casa', entregue: `Entregue${d.comprador ? ` para ${d.comprador}` : ''}` }[d.motivo] || 'Contagem'}: ${p?.nome || ''}`, quantia(d.delta, p?.un || '')];
    case 'produto': return [`Produto: ${d.nome || p?.nome}${d.ativo === false ? ' (arquivado)' : ''}`, d.preco != null ? reais(d.preco) : ''];
    case 'cliente': return [`Cliente: ${d.nome || nomeCliente(d.cid)}`, d.deveAntes ? reais(d.deveAntes) : ''];
    case 'animal': return [`Animal: ${d.nome || app.E.animais.get(d.aid)?.nome || ''}`, ''];
    case 'animal_mov': return [`${{ nasceu: 'Nasceu', comprou: 'Comprei', vendeu: 'Vendi', morreu: 'Morreu', abateu: 'Virou carne' }[d.motivo]}: ${app.E.animais.get(d.aid)?.nome || 'animal'}`, d.valor ? reais(d.valor) : String(Math.abs(d.delta))];
    case 'tratamento': return [`Vacina ou remédio: ${d.remedio}`, ''];
    case 'lembrete': return [`Lembrete ${d.feito ? 'feito' : d.texto ? `criado: ${d.texto}` : 'adiado'}`, ''];
    case 'config': return [d.pix !== undefined ? 'Chave Pix' : Object.keys(d).some((k) => k.startsWith('funcao:')) ? 'Nova função' : 'Dia do fechamento', ''];
    case 'encomenda': return d.muda ? ['Encomenda mudada', reais(d.muda.total)] : d.total != null ? [`Encomenda de ${nomeCliente(d.cid)}`, reais(d.total)] : ['Encomenda cancelada', ''];
    case 'custos': return ['Conta do leite e queijo', ''];
    case 'loja': return [`Loja: ${d.nome}`, ''];
    case 'item': return [`Item de compra: ${d.nome || app.E.itens.get(d.iid)?.nome || ''}`, ''];
    case 'conta': return [`Conta a pagar: ${d.descricao}`, reais(d.valor)];
    case 'producao': return [`Produção: ${quantia(d.qtd, p?.un || '')} ${p?.nome || ''}${d.parceiro ? ` · leite de ${d.parceiro}` : ''}`, ''];
    case 'preco': return [`Preço: ${app.E.itens.get(d.iid)?.nome || 'item'} na ${app.E.lojas.get(d.fid)?.nome || 'loja'}`, reais(d.preco)];
    case 'pagamento': { const c = banco.lancamentos.get(d.alvo); return ['Conta paga', c ? `− ${reais(c.dados.valor)}` : '']; }
    case 'categoria': return [`Categoria: ${d.nome || ''}`, ''];
    case 'bonus': return [`Bônus entregue: ${nomeCliente(d.cid)}`, ''];
    default: return [l.tipo, ''];
  }
}

// ---------- Desenho ----------
Object.assign(TELAS, sitio.TELAS, compras.TELAS, analise.TELAS, prazoFiado.TELAS, valer.TELAS, encomendas.TELAS, tarefas.TELAS, perfil.TELAS, custo.TELAS, insumo.TELAS);
const AREA_DA_TELA = { linkPedido: 'loja', entregas: 'loja', avisar: 'loja', mensagem: 'loja', grupos: 'sitio', grupo: 'sitio', ordenha: 'sitio', cadastroSitio: 'sitio', tarefas: 'sitio', novaTarefa: 'sitio', encomendas: 'loja', novaEncomenda: 'loja', inicio: 'inicio', margens: 'loja', clientes: 'loja', valer: 'loja', valerProduto: 'loja', valerCaminho: 'loja', calc: 'loja', areaLoja: 'loja', cadastro: 'loja', custo: 'sitio', insumos: 'sitio', receita: 'loja', tiposProduto: 'loja', historicoCategoria: 'loja', tiposBicho: 'sitio', taxas: 'loja', bonus: 'loja', promocoes: 'loja', areaSitio: 'sitio', historico: 'historico', producao: 'loja', estoque: 'loja', fiado: 'loja', dinheiro: 'loja', verProduto: 'loja', produto: 'loja', entrada: 'loja', cliente: 'loja', fechamento: 'loja', despesa: 'loja', retirada: 'loja', extrato: 'loja', contas: 'loja',
  vender: 'vender', lembretes: 'sitio', animais: 'sitio', animal: 'sitio', novoAnimal: 'sitio', vacinas: 'sitio', vacina: 'sitio', lista: 'sitio', precos: 'sitio', preco: 'sitio', fornecedores: 'loja', novaLoja: 'loja' };
// Funcionário só abre o que foi liberado. Tarefas é de todos.
const LIVRES = ['inicio', 'tarefas', 'novaTarefa', 'perfil', 'pessoa'];
const TELAS_DE = {
  vender: ['vender', 'cliente', 'fiado'],
  estoque: ['areaLoja', 'estoque', 'verProduto', 'produto', 'entrada', 'cadastro', 'tiposProduto', 'historicoCategoria', 'fornecedores', 'novaLoja', 'promocoes'],
  encomendas: ['areaLoja', 'encomendas', 'novaEncomenda', 'mensagem', 'entregas', 'avisar', 'linkPedido'],
  producao: ['areaLoja', 'areaSitio', 'producao', 'ordenha'],
  animais: ['grupos', 'grupo', 'areaSitio', 'animais', 'animal', 'novoAnimal', 'vacinas', 'vacina', 'lembretes', 'ordenha', 'cadastroSitio', 'tiposBicho', 'lista', 'precos', 'preco', 'fornecedores', 'novaLoja'],
};
const ACAO_DE = { produzir: ['producao', 'animais'], novaProducao: ['producao', 'animais'], ofertaZap: ['estoque'], chegou: ['estoque'], venderAnimal: ['vender'], novaCategoria: ['estoque', 'producao', 'animais'] };
function podeTela(tela) {
  if (banco.admin() || LIVRES.includes(tela)) return true;
  if (tela === 'equipe' || tela === 'novoFuncionario') return false;
  // Quem é só da loja anota a produção dela, sem abrir a área do sítio.
  if (tela === 'areaSitio' && !banco.pode('dinheiro') && !banco.pode('animais') && equipe.meusGrupos().includes('Loja') && !equipe.meusGrupos().includes('Sítio')) return false;
  return banco.pode('dinheiro') || Object.entries(TELAS_DE).some(([area, telas]) => telas.includes(tela) && banco.pode(area));
}
// Tira da tela os botões que a pessoa não pode usar, e os grupos que ficarem vazios.
function esconder(m) {
  if (banco.admin()) return;
  for (const b of $$('button[data-a]', m)) {
    const { a, tela } = b.dataset, areas = ACAO_DE[a];
    if (!(['ir', 'aba', 'trocar'].includes(a) && !podeTela(tela)) && !(areas && !areas.some(banco.pode))) continue;
    // Nome de vaca, por exemplo, continua aparecendo: só deixa de ser toque.
    if (b.classList.contains('nome')) b.removeAttribute('data-a'); else b.remove();
  }
  for (const d of $$('details.dobra', m)) { const b = d.querySelector(':scope > .blocos'); if (b && !b.children.length) d.remove(); }
  for (const h of $$('h2.titulo-grupo', m)) if (h.nextElementSibling && !h.nextElementSibling.children.length && !h.nextElementSibling.textContent.trim()) { h.nextElementSibling.remove(); h.remove(); }
}
function desenharNav() {
  const atual = aqui().tela === 'despesa' && aqui().id === 'sitio' ? 'sitio' : AREA_DA_TELA[aqui().tela];
  const b = (area, tela, ic, nome, extra = '') => `<button data-a="aba" data-tela="${tela}" class="${extra} ${area === atual ? 'ativo' : ''}" ${area === atual ? 'aria-current="page"' : ''}>${icone(ic)}<span>${nome}</span></button>`;
  const itens = [['inicio', 'inicio', 'casa', 'Início'], ['loja', 'areaLoja', 'loja', 'Loja'], ['vender', 'vender', 'vender', 'Vender', 'principal'],
    ['sitio', 'areaSitio', 'sitio', 'Sítio'], ['historico', 'historico', 'historico', 'Histórico']].filter(([, tela]) => podeTela(tela));
  if (!podeTela('areaSitio')) itens.splice(1, 0, ['sitio', 'tarefas', 'tarefa', 'Tarefas']);
  $('#nav').style.gridTemplateColumns = `repeat(${itens.length}, 1fr)`;
  $('#nav').innerHTML = itens.map((i) => b(...i)).join('') + `<button class="assistente" data-a="assistente" aria-label="Assistente">${icone('microfone')}</button>`;
}

function desenhar(rolarTopo) {
  if (rolarTopo) document.activeElement?.blur(); // fecha o teclado ao trocar de tela
  if (banco.temNuvem && !banco.situacao.sessao) return desenharLogin();
  if (!banco.ativo()) return desenharEspera();
  if (!podeTela(aqui().tela)) pilha = [{ tela: 'inicio' }];
  const { tela, id } = aqui();
  avisosPush.manterInscrito();
  // Desfizeram o cadastro que estava aberto: volta uma tela.
  const de = { animal: app.E.animais, verProduto: app.E.produtos, entrada: app.E.produtos, cliente: app.E.clientes }[tela];
  if (de && !de.has(id)) return voltar();
  const t = TELAS[tela]({ id });
  $('#topo').innerHTML = `${pilha.length > 1 ? '<button class="voltar" data-a="voltar" aria-label="Voltar">‹</button>' : `<button class="avatar" data-a="situacao" aria-label="Meu perfil"><img class="marca" src="${esc(banco.minhaFoto() || MARCA)}" alt=""></button>`}<h1>${t.titulo}</h1><button class="sinal" id="sinal" data-a="situacao"></button>`;
  const m = $('main');
  m.innerHTML = (banco.situacao.precisaEntrar ? '<div class="carta aviso"><h2>Entre de novo para enviar</h2><p>Pode continuar usando. O que lançar fica guardado aqui.</p><button class="botao" data-a="reentrar">Entrar</button></div>' : '') + t.corpo;
  m.className = t.carrinho && carrinho.size ? (cestaAberta ? 'com-carrinho aberta' : 'com-carrinho') : '';
  esconder(m);
  resumirEscolhas(m);
  [...m.children].forEach((x, i) => x.style.setProperty('--i', Math.min(i, 8)));
  if (tocado) { $(`.produto[data-id="${tocado}"]`, m)?.classList.add('salto'); tocado = ''; }
  if (rolarTopo) { void m.offsetWidth; m.classList.add('entrando'); }
  filtrar(m);
  desenharCarrinho(t.carrinho);
  desenharNav();
  $('#nav').hidden = Boolean(t.formulario || (t.carrinho && carrinho.size && cestaAberta));
  desenharSinal();
  if (rolarTopo) { scrollTo(0, 0); $('#topo').classList.remove('rolou'); }
}

function desenharSinal() {
  const s = $('#sinal'); if (!s) return;
  const r = banco.recusados(), n = banco.pendentes(), erro = banco.situacao.erro && banco.situacao.erro !== 'internet';
  const [classe, texto] = !banco.temNuvem ? ['espera', banco.demo ? 'Demonstração' : 'Teste'] : erro || banco.situacao.precisaEntrar ? ['erro', n ? `${n} não enviado${n > 1 ? 's' : ''}` : 'Sem envio']
    : r ? ['erro', `${r} não aceito${r > 1 ? 's' : ''}`] : n ? ['espera', `${n} esperando`] : !navigator.onLine || banco.situacao.erro ? ['espera', 'Sem internet'] : ['', 'Salvo'];
  s.className = `sinal ${classe}`; s.innerHTML = `<i></i>${texto}`;
}

function desenharCarrinho(mostra) {
  const c = $('#carrinho');
  if (!carrinho.size) { outroDia = ''; clienteDaVenda = ''; }
  c.hidden = !mostra || !carrinho.size;
  if (!carrinho.size) cestaAberta = false;
  guardarCarrinho();
  if (c.hidden) { c.innerHTML = ''; return; }
  c.className = `carrinho ${cestaAberta ? 'aberta' : ''}`;
  if (!cestaAberta) {
    const n = carrinho.size;
    c.innerHTML = `<div><button class="cobrar" data-a="abrirCesta"><span>${n} ${n === 1 ? 'item' : 'itens'}</span><strong>${reais(totalCarrinho())}</strong><b>Cobrar ${icone('seta')}</b></button></div>`;
    return;
  }
  const itens = [...carrinho.values()];
  c.innerHTML = `<div><button class="puxador" data-a="fecharCesta">Escolher mais produtos</button><div class="itens">${itens.map((i) => { const p = coisa(i.pid); return `<div class="item">
      <button class="nome" data-a="mudarItem" data-id="${i.pid}">${esc(p.nome)}<small>${quantia(i.qtd, p.un)} × ${reais(i.preco)}</small></button>
      <button class="redondo" data-a="menos" data-id="${i.pid}" aria-label="Tirar ${esc(p.nome)}">−</button>
      ${p.un === 'kg' || (p.animal && p.estoque <= 1000) ? '' : `<button class="redondo" data-a="mais" data-id="${i.pid}" aria-label="Mais ${esc(p.nome)}">+</button>`}</div>`; }).join('')}</div>
    ${['leite', 'ovo'].map((c) => itens.some((i) => categoria(coisa(i.pid)) === c) ? sitio.avisoCarencia(c) : '').join('')}
    ${itens.some((i) => i.qtd > coisa(i.pid).estoque) ? '<p class="negativo apoio">Tem item acima do estoque. Dá para vender, depois confira.</p>' : ''}
    <div class="total"><button class="limpar" data-a="limpar">Limpar</button><button class="limpar" data-a="diaDaVenda">${outroDia ? `Dia ${dataBr(outroDia).slice(0, 5)}` : 'Hoje'}</button><span>Total</span><strong>${reais(totalCarrinho())}</strong></div>
    <button class="quem" data-a="quemComprou">${icone('caderno')}<span>${clienteDaVenda ? esc(nomeCliente(clienteDaVenda)) : 'Cliente (se quiser)'}</span></button>
    <div class="pagar"><button class="botao" data-a="pagar" data-forma="dinheiro">Dinheiro</button><button class="botao" data-a="pagar" data-forma="pix">Pix</button>
      <button class="botao" data-a="pagar" data-forma="cartao">Cartão</button><button class="botao amarelo" data-a="pagar" data-forma="fiado">Fiado</button></div></div>`;
}
const CHAVE_CESTA = `sitio-cesta-${app.perfil}${banco.demo ? '-demo' : ''}`;
function guardarCarrinho() {
  if (app.previa) return;
  try { localStorage.setItem(CHAVE_CESTA, JSON.stringify([...carrinho])); } catch { /* sem guardar */ }
}
function retomarCarrinho() {
  if (app.previa) return;
  try { carrinho = new Map((JSON.parse(localStorage.getItem(CHAVE_CESTA)) || []).filter(([pid]) => coisa(pid) && app.E.animais.get(pid)?.ativo !== false)); } catch { /* sem guardar */ }
}
const totalCarrinho = () => [...carrinho.values()].reduce((s, i) => s + valorItem(i.preco, i.qtd), 0);

const codigoConvite = new URLSearchParams(location.search).get('convite') || '';
let cadastrando = Boolean(codigoConvite);
function desenharLogin(aviso = '') {
  $('#topo').innerHTML = `<h1>${cadastrando ? 'Crie sua senha' : 'Entre no app'}</h1>`;
  $('#carrinho').hidden = true;
  $('#nav').hidden = true;
  $('main').innerHTML = `${codigoConvite ? '' : cartaInstalar()}${equipe.formLogin(codigoConvite, cadastrando, aviso)}${banco.situacao.sessao ? '<button class="botao claro" data-a="agoraNao">Agora não</button>' : ''}`;
}

function desenharEspera() {
  $('#topo').innerHTML = `<h1>Olá, ${esc(autor())}</h1>`;
  $('#carrinho').hidden = true;
  $('#nav').hidden = true;
  $('main').innerHTML = `<div class="carta aviso"><h2>Sem acesso</h2><p>Peça ao administrador para liberar você.</p></div>
    <button class="botao" data-a="sincronizar">Tentar de novo</button><button class="botao claro" data-a="sairApp">Sair</button>`;
}

// ---------- Caminho entre as telas ----------
const subir = (n = 1) => {
  pilha.splice(Math.max(1, pilha.length - n));
  const y = aqui().y || 0; desenhar(); scrollTo(0, y); // Volta no mesmo lugar da lista.
  if (depois) { const f = depois; depois = null; f(); }
  if (pendente) { const t = pendente; pendente = null; if (t !== 'inicio') ir(t); }
};
const ir = (tela, id) => { if (!podeTela(tela)) return torrada('Seu cadastro não abre essa parte.'); calarTorrada(); aqui().y = scrollY; pilha.push({ tela, id }); if (!app.previa) history.pushState(null, ''); desenhar(true); };
// No celular, o botão Voltar do Android e a seta da tela fazem o mesmo caminho.
let descer = 1, depois = null;
const voltar = (n) => { descer = typeof n === 'number' ? n : 1; if (app.previa) subir(descer); else history.go(-descer); };
// O que vem depois de salvar só abre quando a tela anterior já voltou.
const concluir = (fn) => { if (pilha.length > 1) { depois = fn || null; voltar(); } else { desenhar(true); fn?.(); } };
addEventListener('popstate', () => {
  if ($('#folha').open) { fechar(); history.pushState(null, ''); return; }
  subir(descer); descer = 1;
});
app.ler = (texto, tipo) => tipo === 'inteiro'
  ? (/^\d{1,3}(\.\d{3})*$|^\d+$/.test(String(texto).trim()) ? Number(String(texto).replace(/\./g, '')) * 1000 : null)
  : lerNumero(texto, tipo);
app.desenhar = () => desenhar();
app.concluir = concluir;
app.ir = ir;
app.aquiId = () => aqui().id;
app.voltar = () => voltar();
app.aqui = () => aqui();

// ---------- Toques ----------
const ACOES = {
  ir: (b) => ir(b.dataset.tela, b.dataset.id),
  trocar(b) { pilha[pilha.length - 1] = { tela: b.dataset.tela }; desenhar(true); },
  aba(b) {
    const t = b.dataset.tela;
    if (pilha.length > 1) { pendente = t; voltar(pilha.length - 1); } else if (t !== 'inicio') ir(t); else desenhar(true);
  },
  filtrar(b) {
    app.filtro[b.dataset.chave] = b.dataset.id;
    for (const x of b.parentElement.children) x.classList.toggle('ativo', x === b);
    filtrar();
  },
  abrirCesta() { cestaAberta = true; desenhar(); },
  fecharCesta() { cestaAberta = false; desenhar(); },
  todosAvisos() { verAvisos = true; desenhar(); },
  verMais() { quantos += 150; desenhar(); },
  limpar() { carrinho = new Map(); outroDia = ''; desenhar(); },
  venderAnimal(b) {
    const a = app.E.animais.get(b.dataset.id), no = carrinho.get(a.aid);
    folha(`<h2>Vender ${esc(a.nome)}</h2>${sitio.carencias().some((t) => t.aids.includes(a.aid)) ? '<p class="erro-caixa carta"><b>Está em carência de remédio. Avise quem comprar.</b></p>' : ''}${a.lote ? campo(`Quantos (tem ${a.qtd})`, 'qtd', `inputmode="numeric" required value="${no ? no.qtd / 1000 : 1}"`) : ''}
      ${campo(a.lote ? 'Preço de cada um (R$)' : 'Preço (R$)', 'preco', `${num} required value="${no ? emTexto(no.preco, 100, 2) : ''}"`)}<button class="botao">Pôr na venda</button>${no ? `<button type="button" class="botao perigo" data-a="tirarAnimal" data-id="${a.aid}">Tirar da venda</button>` : ''}`, (f) => {
      let qtd = 1000;
      if (a.lote) { qtd = precisaNumero(f, 'qtd', 'inteiro'); if (qtd == null) return; if (qtd > a.qtd * 1000) return torrada(`Só tem ${a.qtd}.`); }
      const preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return;
      carrinho.set(a.aid, { pid: a.aid, qtd, preco, animal: true }); fechar();
      if (aqui().tela === 'vender') desenhar(); else ir('vender');
    });
  },
  tirarAnimal(b) { carrinho.delete(b.dataset.id); fechar(); desenhar(); },
  quemComprou() {
    folha(`<h2>Quem está comprando?</h2>${campo('Nome', 'nome', 'maxlength="40" class="busca" data-chave="quem" placeholder="Procurar ou escrever nome novo"')}
      ${app.E.clientes.size ? `<div class="lista rolavel">${clientesOrdenados().map((c) => `<button type="button" data-a="escolherCliente" data-id="${c.cid}" ${achavel('quem', c.nome)}><span>${esc(c.nome)}</span></button>`).join('')}</div>` : ''}
      <button class="botao">Usar este nome</button>${clienteDaVenda ? '<button type="button" class="botao claro" data-a="escolherCliente" data-id="">Sem nome</button>' : ''}`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return torrada('Escreva o nome ou toque no cliente.');
      const cid = await acharOuCriarCliente(nome); if (!cid) return;
      clienteDaVenda = cid; fechar(); desenhar();
    });
  },
  escolherCliente(b) { clienteDaVenda = b.dataset.id; fechar(); desenhar(); },
  diaDaVenda() {
    folha(`<h2>Quando foi a venda?</h2>${campo('Dia', 'dia', `type="date" required value="${outroDia || diaLocal()}" max="${diaLocal()}"`)}<button class="botao">Pronto</button>`, (f) => {
      const d = f.elements.dia.value; outroDia = d && d !== diaLocal() ? d : ''; fechar(); desenhar();
    });
  },
  novaConta() {
    folha(`<h2>Conta para pagar</h2>${campo('O que é', 'descricao', 'required maxlength="60" placeholder="Ex.: luz, ração"')}${campo('Valor (R$)', 'valor', `${num} required`)}${campo('Vence em', 'vence', `type="date" required`)}
      ${grupo('É da', fichas('area', { loja: 'Loja', sitio: 'Sítio' }, app.perfil === 'aldo' ? 'sitio' : 'loja'))}<button class="botao">Salvar</button>`, async (f) => {
      const descricao = f.elements.descricao.value.trim(), vence = f.elements.vence.value; if (!descricao || !vence) return;
      const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
      fechar(); await lancar('conta', { descricao, valor, vence, area: f.elements.area.value }, 'Conta anotada');
    });
  },
  async voltarVender(b) { const p = app.E.produtos.get(b.dataset.id); await lancar('produto', { pid: p.pid, nome: p.nome, ativo: true }, `${p.nome} voltou`); },
  voltar: () => voltar(), fechar,
  verComo(b) { app.perfil = b.dataset.id; desenhar(true); },
  mudarAtalhos() {
    const meus = meusAtalhos();
    folha(`<h2>Meus atalhos</h2><p class="apoio">Marque até 6.</p><div class="marcar">${Object.entries(ATALHOS).map(([k, [ic, nome]]) => `<label><input type="checkbox" name="atalho" value="${k}" ${meus.includes(k) ? 'checked' : ''}><span>${icone(ic)}${nome}</span></label>`).join('')}</div><label class="opcao"><input type="checkbox" name="letra" ${document.documentElement.classList.contains('letra-grande') ? 'checked' : ''}> Letra grande</label><button class="botao">Salvar</button>`, (f) => {
      letraGrande(f.elements.letra.checked);
      const nova = [...f.querySelectorAll('[name=atalho]:checked')].map((x) => x.value);
      if (!nova.length || nova.length > 6) return torrada('Marque de 1 a 6.');
      fixados[app.perfil] = nova;
      if (!app.previa) try { localStorage.setItem(`sitio-atalhos-${app.perfil}`, JSON.stringify(nova)); } catch { /* sem guardar */ }
      fechar(); desenhar();
    });
  },
  letraMaior() { letraGrande(!document.documentElement.classList.contains('letra-grande')); },
  situacao: () => { if (aqui().tela !== 'perfil') ir('perfil'); },
  sincronizar: () => banco.sincronizar().then(() => desenhar()),
  reentrar: () => desenharLogin(),
  trocarLogin(b) { cadastrando = Boolean(b.dataset.novo); desenharLogin(); },
  sairApp() {
    const n = banco.ativo() ? banco.pendentes() : 0;
    confirmar('Sair deste login?', n ? `Há ${n} lançamento(s) sem enviar. Envie antes de sair.` : 'Para voltar, precisa de internet.', n ? 'Entendi' : 'Sair',
      async () => { if (n) return; await banco.sair(); app.E = calcular([]); carrinho = new Map(); pilha = [{ tela: 'inicio' }]; desenharLogin(); });
  },
  agoraNao: () => desenhar(true),
  async instalar() { const c = convite; convite = null; await c?.prompt(); desenhar(); },

  por(b) {
    calarTorrada(); // Não tampa os botões de pagamento da próxima venda.
    const p = app.E.produtos.get(b.dataset.id);
    if (p.un === 'kg') return ACOES.mudarItem(b);
    ACOES.mais(b);
  },
  mais(b) {
    const p = coisa(b.dataset.id), i = carrinho.get(p.pid);
    if (p.animal && i && i.qtd >= p.estoque) return torrada(`Só tem ${p.estoque / 1000}.`);
    carrinho.set(p.pid, { pid: p.pid, qtd: (i?.qtd || 0) + 1000, preco: i?.preco ?? precoDe(p) });
    tocado = p.pid; desenhar();
  },
  menos(b) {
    const i = carrinho.get(b.dataset.id), kg = coisa(b.dataset.id).un === 'kg';
    if (kg || i.qtd <= 1000) carrinho.delete(b.dataset.id); else i.qtd -= 1000;
    desenhar();
  },
  mudarItem(b) {
    if (app.E.animais.has(b.dataset.id)) return ACOES.venderAnimal(b);
    const p = app.E.produtos.get(b.dataset.id), i = carrinho.get(p.pid);
    folha(`<h2>${esc(p.nome)}</h2>${campo(p.un === 'kg' ? 'Quantos quilos' : `Quantidade (${UNIDADES[p.un]})`, 'qtd', `inputmode="decimal" required placeholder="${p.un === 'kg' ? '0,500' : '1'}" value="${i ? emTexto(i.qtd, 1000, 0) : ''}"`, p.un === 'kg' ? 'Meio quilo é 0,5' : '')}
      ${campo(`Preço por ${UNIDADES[p.un]} (R$)`, 'preco', `${num} required value="${emTexto(i?.preco ?? precoDe(p), 100, 2)}"`, 'Mude só se deu desconto')}<button class="botao">Pronto</button>`, (f) => {
      const qtd = precisaNumero(f, 'qtd', tipoQtd(p)); if (qtd == null) return;
      const preco = precisaNumero(f, 'preco', 'dinheiro', 0); if (preco == null) return;
      const por = () => { carrinho.set(p.pid, { pid: p.pid, qtd, preco }); desenhar(); };
      if (p.un === 'kg' && qtd > 30000) return confirmar(`São ${quantia(qtd, 'kg')} mesmo?`, 'Meio quilo é 0,5 e não 500.', 'Sim, está certo', por);
      fechar(); por();
    });
  },
  pagar(b) {
    const forma = b.dataset.forma;
    if (forma === 'cartao') return folha(`<h2>Qual maquininha?</h2>${Object.entries(MAQUINAS).map(([k, t]) => `<button type="button" class="botao" data-a="vender" data-forma="cartao" data-maquina="${k}">${t}</button>`).join('')}<button type="button" class="botao claro" data-a="aproximar">InfinitePay no celular (aproximação)</button>`);
    if (forma === 'fiado' && clienteDaVenda) return ACOES.fiadoPara({ dataset: { cid: clienteDaVenda } });
    if (forma === 'fiado') return folha(`<h2>Fiado para quem?</h2>
      ${campo('Nome do cliente', 'nome', 'maxlength="40" class="busca" data-chave="quem" placeholder="Procurar ou escrever nome novo"')}
      ${app.E.clientes.size ? `<div class="lista rolavel">${clientesOrdenados().map((c) => `<button type="button" data-a="fiadoPara" data-cid="${c.cid}" ${achavel('quem', c.nome)}><span>${esc(c.nome)}</span><span class="valor">${situacaoCliente(c)}</span></button>`).join('')}</div>` : ''}
      <button class="botao">Vender para cliente novo</button>`, (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return torrada('Escreva o nome ou toque no cliente.');
      const c = buscarCliente(nome); if (c) return ACOES.fiadoPara({ dataset: { cid: c.cid } });
      (async () => { const cid = await acharOuCriarCliente(nome); if (cid) ACOES.fiadoPara({ dataset: { cid } }); })();
    });
    if (forma === 'dinheiro') return folha(`<h2>Recebeu quanto?</h2><span class="grande">Total ${reais(totalCarrinho())}</span>
      <button type="button" class="botao ganho" data-a="vender" data-forma="dinheiro">Valor exato</button>
      ${campo('Ou escreva o que entregaram (R$)', 'valor', num)}<p class="troco" role="status"></p><button class="botao">Vender e dar o troco</button>`, (f) => {
      const v = precisaNumero(f, 'valor', 'dinheiro'); if (v == null) return;
      const falta = totalCarrinho() - v; if (falta > 0) return torrada(`Faltam ${reais(falta)}.`);
      vender('dinheiro');
    });
    vender(forma);
  },
  // Abre o app da InfinitePay já com o valor. Ele não responde de volta com segurança: quem confirma é a pessoa.
  aproximar() {
    const total = totalCarrinho();
    if (total < 100) return torrada('O mínimo é R$ 1,00.');
    const link = (tipo) => `infinitepaydash://infinitetap-app?${new URLSearchParams({ amount: total, payment_method: tipo, installments: 1, order_id: Date.now(), result_url: location.href.split('#')[0], app_client_referrer: 'ALProdutosCaipira', ...(/iPhone|iPad/.test(navigator.userAgent) && { af_force_deeplink: 'true' }) })}`;
    folha(`<h2>Cobrar ${reais(total)}</h2><a class="botao" href="${esc(link('debit'))}">Débito</a><a class="botao" href="${esc(link('credit'))}">Crédito</a>
      <p class="apoio">Abre o app InfinitePay. Depois de aprovado, volte e confirme.</p><button type="button" class="botao ganho" data-a="vender" data-forma="cartao" data-maquina="infinitepay">Aprovou: anotar venda</button>`);
  },
  fiadoPara(b) {
    prazoFiado.pedirPrazo(app.E.clientes.get(b.dataset.cid), [...carrinho.values()], (partes) => vender('fiado', { cid: b.dataset.cid }, partes));
  },
  vender: (b) => vender(b.dataset.forma, b.dataset.maquina ? { maquina: b.dataset.maquina } : { cid: b.dataset.cid }),

  chegou() {
    folha(`<h2>O que chegou?</h2>${produtosAtivos().length ? '' : '<p>Cadastre o primeiro produto.</p><button type="button" class="botao" data-a="ir" data-tela="produto">Cadastrar produto</button>'}<div class="lista">${produtosAtivos().map((p) => `<button type="button" data-a="chegouEste" data-id="${p.pid}"><span>${esc(p.nome)}</span></button>`).join('')}</div>`);
  },
  mudarMinimo(b) {
    const p = app.E.produtos.get(b.dataset.id);
    folha(`<h2>${esc(p.nome)}: mínimo</h2>${campo('Avisar quando tiver menos de', 'minimo', `inputmode="decimal" required value="${p.minimo ? emTexto(p.minimo, 1000, 0) : ''}"`, 'Na metade disso o alerta fica urgente. Zero desliga.')}<button class="botao">Salvar</button>`, async (f) => {
      const minimo = precisaNumero(f, 'minimo', 'peso', 0); if (minimo == null) return;
      const { estoque, custo, ...dados } = app.E.produtos.get(p.pid); // estoque e custo continuam os calculados
      fechar(); await lancar('produto', { ...dados, minimo }, 'Mínimo salvo');
    });
  },
  chegouEste(b) { fechar(); ir('entrada', b.dataset.id); },
  contar(b) {
    const p = app.E.produtos.get(b.dataset.id);
    folha(`<h2>Quantos tem de verdade?</h2><p>No app consta ${quantia(p.estoque, p.un)}.</p>${campo(`Contei (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required')}<button class="botao">Corrigir</button>`, async (f) => {
      const q = precisaNumero(f, 'qtd', tipoQtd(p), 0); if (q == null) return;
      const delta = q - app.E.produtos.get(p.pid).estoque; fechar();
      if (!delta) return torrada('Já estava certo');
      await lancar('ajuste', { pid: p.pid, delta, total: q, motivo: 'contagem' }, 'Estoque corrigido');
    });
  },
  usei(b) {
    const p = app.E.produtos.get(b.dataset.id);
    folha(`<h2>${esc(p.nome)}: quanto usou em casa?</h2>${campo(p.un === 'dz' ? 'Quantos ovos' : `Quantidade (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required')}<button class="botao">Salvar</button>`, async (f) => {
      let q = precisaNumero(f, 'qtd', p.un === 'dz' || p.un === 'un' ? 'inteiro' : 'peso'); if (q == null) return;
      if (p.un === 'dz') q /= 12; // em casa se conta ovo por ovo
      if (q > p.estoque && !f.dataset.conferido) { f.dataset.conferido = 1; return torrada(`Só tem ${quantia(p.estoque, p.un)}. Toque em Salvar de novo para anotar.`); }
      fechar(); await lancar('ajuste', { pid: p.pid, delta: -q, motivo: 'casa' }, 'Anotado: usado em casa');
    });
  },
  perdeu(b) {
    const p = app.E.produtos.get(b.dataset.id);
    folha(`<h2>Quanto estragou?</h2>${campo(`Quantidade (${UNIDADES[p.un]})`, 'qtd', 'inputmode="decimal" required')}<button class="botao">Dar baixa</button>`, async (f) => {
      const q = precisaNumero(f, 'qtd', tipoQtd(p)); if (q == null) return;
      fechar(); await lancar('ajuste', { pid: p.pid, delta: -q, motivo: 'perda' }, 'Baixa feita');
    });
  },
  async tirarProduto(b) {
    const p = app.E.produtos.get(b.dataset.id);
    if (await lancar('produto', { pid: p.pid, nome: p.nome, ativo: false }, `${p.nome} saiu da venda`)) { carrinho.delete(p.pid); voltar(Math.min(2, pilha.length - 1)); }
  },

  excluirProduto(b) {
    const p = app.E.produtos.get(b.dataset.id);
    confirmar(`Excluir “${p.nome}”?`, 'O que já foi vendido continua no histórico.', 'Excluir', async () => {
      if (await lancar('produto', { pid: p.pid, nome: p.nome, ativo: false, apagado: true }, `${p.nome} excluído`)) { carrinho.delete(p.pid); voltar(Math.min(2, pilha.length - 1)); }
    });
  },
  novoCliente() {
    folha(`<h2>Novo cliente</h2>${campo('Nome', 'nome', 'required maxlength="40"')}${campo('WhatsApp com DDD (se tiver)', 'tel', 'type="tel" maxlength="20"')}${campo('Já deve quanto? (R$)', 'deve', num, 'Do caderno, se tiver')}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      const deve = f.elements.deve.value.trim() ? precisaNumero(f, 'deve', 'dinheiro', 0) : 0; if (deve == null) return;
      if (buscarCliente(nome)) return torrada('Já existe um cliente com esse nome.');
      fechar(); await lancar('cliente', { cid: banco.novoId(), nome, deveAntes: deve, tel: f.elements.tel.value.trim() }, `${nome} cadastrado`);
    });
  },
  excluirCliente(b) {
    const c = app.E.clientes.get(b.dataset.id);
    confirmar(`Excluir ${c.nome}?`, 'Só dá para excluir quem nunca comprou.', 'Excluir', async () => {
      const cadastros = app.E.historico.filter((l) => l.tipo === 'cliente' && l.dados.cid === c.cid);
      await lancarVarios(cadastros.map((l) => ({ tipo: 'anula', dados: { alvo: l.id } })), 'Cliente excluído');
    });
  },
  mudarCliente(b) {
    const c = app.E.clientes.get(b.dataset.id);
    folha(`<h2>Mudar dados</h2>${campo('Nome', 'nome', `required maxlength="40" value="${esc(c.nome)}"`)}${campo('WhatsApp com DDD', 'tel', `type="tel" maxlength="20" value="${esc(c.tel)}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      const outro = buscarCliente(nome); if (outro && outro.cid !== c.cid) return torrada('Já existe um cliente com esse nome.');
      const tel = f.elements.tel.value.trim();
      fechar(); await lancar('cliente', { cid: c.cid, nome, tel }, 'Dados mudados');
    });
  },
  receber(b) {
    const c = app.E.clientes.get(b.dataset.id);
    folha(`<h2>${esc(c.nome)} pagou quanto?</h2>${campo('Valor (R$)', 'valor', `${num} required value="${c.deve > 0 ? emTexto(c.deve, 100, 2) : ''}"`, 'Se pagou só uma parte, mude o valor')}
      ${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', 'cartao:infinitepay': 'Cartão InfinitePay', 'cartao:mercadopago': 'Cartão Mercado Pago' }, 'dinheiro'))}<button class="botao">Receber</button>`, async (f) => {
      const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
      const [forma, maquina] = f.elements.forma.value.split(':');
      const salvar = () => lancar('recebimento', { cid: c.cid, valor, forma, ...(maquina && { maquina }) }, `Recebido ${reais(valor)}`);
      if (valor > Math.max(0, c.deve)) return confirmar('Pagou a mais?', `${c.nome} deve ${reais(Math.max(0, c.deve))}. O resto fica de crédito.`, 'Sim, está certo', salvar);
      fechar(); await salvar();
    });
  },
  mandarConta(b) {
    const c = app.E.clientes.get(b.dataset.id);
    zap(c.tel, prazoFiado.mandarContaTexto(c), `Conta de ${c.nome}`);
  },
  mandarExtrato() {
    const { movs, entrou, saiu, fiado } = extratoDoPeriodo();
    const quais = [...formasVistas].map((f) => FORMAS_EXTRATO[f]).join(' + ') || 'tudo';
    compartilhar(`EXTRATO (${PERIODOS[periodo].toLowerCase()}, ${quais})\n\n${movs.map((m) => `${dia(m.quando)} ${sinalDe[m.sentido]} ${reais(m.valor)}${m.sentido === 'fiado' ? ' (fiado)' : ''}  ${m.titulo}`).join('\n')}\n\nEntrou: ${reais(entrou)}\nFiado: ${reais(fiado)}\nSaiu: ${reais(saiu)}\n\nA receber: ${reais(aReceber())}\nA pagar: ${reais(aPagarTotal())}`);
  },
  verForma(b) { const f = b.dataset.id; if (!formasVistas.delete(f)) formasVistas.add(f); desenhar(); },
  pagarConta(b) {
    const c = app.E.aPagar.get(b.dataset.id);
    folha(`<h2>Pagar ${reais(c.valor)}?</h2><p>${esc(c.texto)}</p>${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'pix'))}<button class="botao">Já paguei</button>${banco.admin() ? `<button type="button" class="link perigo" data-a="cancelar" data-id="${c.id}">Anotei errado, excluir</button>` : ''}`, async (f) => {
      const forma = f.elements.forma.value; fechar(); await lancar('pagamento', { alvo: c.id, forma }, 'Conta paga');
    });
  },

  ver(b) {
    const l = banco.lancamentos.get(b.dataset.id), [t, v] = descrever(l), anulado = app.E.anulados.get(l.id);
    folha(`<h2>${esc(t)}</h2>${v ? `<span class="grande">${v}</span>` : ''}${l.dados.forma ? `<p>${nomeForma(l.dados.forma, l.dados.maquina)}</p>` : ''}<p class="apoio">${esc(quem(l.autor))}, ${dia(l.criado_em)} às ${hora(l.criado_em)}${l.dados.dia ? ` · referente a ${dataBr(l.dados.dia)}` : ''}</p>
      ${anulado ? `<p class="negativo">Cancelado por ${esc(quem(anulado.autor))}</p>` : `${l.tipo === 'venda' ? `<button type="button" class="botao" data-a="comprovante" data-id="${l.id}">Mandar comprovante</button>` : ''}
      ${['produto', 'animal', 'loja', 'item', 'lembrete', 'config'].includes(l.tipo) || (l.tipo === 'cliente' && !l.dados.deveAntes) || (l.tipo === 'encomenda' && app.E.encomendas.get(l.dados.eid)?.situacao === 'entregue') || !(banco.admin() || !l.enviado || l.autor === autor()) ? '' : `<button type="button" class="botao perigo" data-a="cancelar" data-id="${l.dados.abate || l.dados.junto ? [...banco.lancamentos.values()].filter((x) => (l.dados.abate && x.dados.abate === l.dados.abate) || (l.dados.junto && x.dados.junto === l.dados.junto)).map((x) => x.id).join(',') : l.id}">Cancelar este lançamento</button><p class="apoio">Se lançou errado, cancele e lance de novo.</p>`}`}`);
  },
  cancelar(b) {
    const ids = b.dataset.id.split(',');
    confirmar('Cancelar este lançamento?', ids.some((i) => banco.lancamentos.get(i)?.tipo === 'entrada') ? 'Também tira do estoque o que entrou.' : 'Use se anotou errado.', 'Sim, cancelar', async () => { await lancarVarios(ids.map((alvo) => ({ tipo: 'anula', dados: { alvo } })), 'Cancelado'); });
  },
  comprovante(b) {
    const todas = b.dataset.id.split(',').map((i) => banco.lancamentos.get(i)), l = todas[0];
    const d = { ...l.dados, itens: todas.flatMap((x) => x.dados.itens), total: todas.reduce((s, x) => s + x.dados.total, 0) };
    const tel = app.E.clientes.get(d.cid)?.tel, texto = (`COMPROVANTE\n${dia(quandoFoi(l))}${d.dia ? '' : ` às ${hora(l.criado_em)}`}\n\n${d.itens.map((i) => { const p = coisa(i.pid); return `${quantia(i.qtd, p.un)} ${p.nome}  ${reais(valorItem(i.preco, i.qtd))}`; }).concat(d.obs || []).join('\n')}\n\nTotal: ${reais(d.total)}${d.sinal ? `\nSinal já pago: ${reais(d.sinal)}` : ''}\nPagamento: ${nomeForma(d.forma, d.maquina)}${d.forma === 'fiado' && d.vence ? `\nPagar até ${dataBr(d.vence)}` : ''}\n\nSem valor fiscal`);
    if (tel) zap(tel, texto, 'Comprovante'); else compartilhar(texto);
  },
  async mesma(b) { await lancar('anula', { alvo: b.dataset.id }) && torrada('Ficou só uma'); },
  async saoDuas(b) { await lancar('distintas', { a: b.dataset.id, b: b.dataset.outra }) && torrada('Ficaram as duas'); },

  copia() {
    const lista = app.E.historico.map(({ id, tipo, dados, autor: a, criado_em }) => ({ id, tipo, dados, autor: a, criado_em }));
    const u = URL.createObjectURL(new Blob([JSON.stringify(lista)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: u, download: `copia-loja-${diaLocal()}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
  },
};

const tipoQtd = (p) => p.un === 'un' ? 'inteiro' : 'peso';
let vendendo = false;
async function vender(forma, extra = {}, partes, conferido) {
  if (vendendo || !carrinho.size) return;
  const t = totalCarrinho();
  // Pega erro de digitação: preço zero, quantidade enorme ou total muito alto.
  if (!conferido && (t <= 0 || t > 500000 || [...carrinho.values()].some((i) => i.qtd > 100000))) {
    fechar(); return confirmar(`Venda de ${reais(t)}. Está certo?`, 'Confira a quantidade e o preço.', 'Sim, vender', () => vender(forma, extra, partes, true));
  }
  vendendo = true;
  const itens = [...carrinho.values()].map((i) => ({ ...i })), total = totalCarrinho();
  fechar();
  if (outroDia) extra = { ...extra, dia: outroDia };
  if (clienteDaVenda && !extra.cid) extra = { ...extra, cid: clienteDaVenda };
  try {
    // No fiado com datas diferentes, cada data vira uma venda.
    const feitas = await lancarVarios((partes || [{ itens, total }]).map((x) => ({ tipo: 'venda', dados: { ...x, forma, ...extra } })), `Vendido: ${reais(total)}${forma === 'fiado' ? ` fiado para ${nomeCliente(extra.cid)}` : ''}`);
    if (feitas?.length) { carrinho = new Map(); outroDia = ''; clienteDaVenda = ''; ultimaVenda = feitas.map((x) => x.id); app.busca.vender = ''; desenhar(true); selar(); }
  } finally { vendendo = false; }
}

function selar() {
  const s = document.createElement('div');
  s.className = 'selado'; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" pathLength="100"/><circle class="fino" cx="50" cy="50" r="38" pathLength="100"/><path pathLength="100" d="M30 52l14 14 27-31"/></svg>';
  document.body.append(s); setTimeout(() => s.remove(), 1100);
}

const buscarCliente = (nome) => [...app.E.clientes.values()].find((c) => simples(c.nome) === simples(nome));
async function acharOuCriarCliente(nome) {
  const c = buscarCliente(nome); if (c) return c.cid;
  const cid = banco.novoId();
  return (await lancar('cliente', { cid, nome })) ? cid : null;
}

const FORMULARIOS = {
  folha: (f) => enviarFolha(f),
  async cadastro_(f) {
    const v = (n) => f.elements[n].value, erro = (t) => { $('[role=alert]', f).textContent = t; };
    if (v('senha') !== v('repete')) return erro('As duas senhas não são iguais.');
    try {
      await banco.cadastrar({ email: v('email').trim().toLowerCase(), senha: v('senha'), convite: codigoConvite });
      cadastrando = false; history.replaceState(null, '', location.pathname); desenhar(true); torrada('Pronto! Sua senha foi criada.');
    } catch (e) { erro(e.message); }
  },
  async login(f) {
    try { await banco.entrar(f.elements.email.value.trim(), f.elements.senha.value); desenhar(true); }
    catch (e) { $('[role=alert]', f).textContent = e.message; }
  },
  async produto(f) {
    const { id } = aqui(), antes = app.E.produtos.get(id);
    const nome = f.elements.nome.value.trim(); if (!nome) return;
    if (todosProdutos().some((p) => p.pid !== id && !p.apagado && simples(p.nome) === simples(nome))) return torrada('Já existe um produto com esse nome.');
    let preco = 0;
    if (f.elements.preco.value.trim()) { preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return; }
    const d = { pid: id || banco.novoId(), nome, preco, un: f.elements.un.value, origem: f.elements.origem.value, cat: f.elements.cat.value, ativo: true };
    const catNova = f.elements.catNova.value.trim();
    if (d.cat === 'nova' && !catNova) return torrada('Escreva o nome da categoria.');
    const fid = d.origem === 'fora' ? f.querySelector('[name=fid]:checked')?.value : '', fnome = f.elements.fnome.value.trim();
    if (fid === 'novo' && !fnome) return torrada('Escreva o nome do fornecedor.');
    for (const [n, tipo] of [['custo', 'dinheiro'], ['minimo', 'peso']]) {
      if (!f.elements[n].value.trim()) { if (n === 'minimo') d.minimo = 0; continue; }
      const v = precisaNumero(f, n, tipo, 0); if (v == null) return;
      // Só grava o custo se a pessoa mudou, para não estragar o custo médio.
      if (n !== 'custo' || antes?.custo == null || (Math.round(antes.custo) !== v && Math.round(antes.base) !== v)) d[n] = v;
    }
    let estoque = 0;
    if (!id && f.elements.estoque.value.trim()) { estoque = precisaNumero(f, 'estoque', 'peso', 0); if (estoque == null) return; }
    const foto = fotoEscolhida(f);
    if (foto) { try { d.foto = await reduzirFoto(foto); } catch { return torrada('Não consegui abrir essa foto. Tente outra.'); } }
    if (d.cat === 'nova' && !(d.cat = await cadastro.criarCategoria('produto', catNova))) return;
    if (fid === 'novo') {
      d.fid = compras.lojas().find((l) => simples(l.nome) === simples(fnome))?.fid || banco.novoId();
      if (!app.E.lojas.has(d.fid) && !(await lancar('loja', { fid: d.fid, nome: fnome, tel: f.elements.ftel.value.trim() }))) return;
    } else if (fid) d.fid = fid;
    if (!(await lancar('produto', d))) return;
    if (estoque) await lancar('ajuste', { pid: d.pid, delta: estoque, total: estoque, motivo: 'contagem' });
    torrada(id ? 'Produto atualizado' : 'Produto cadastrado');
    // Queijo novo já pede a receita, para o custo nascer certo.
    concluir(!id && banco.pode('dinheiro') && ['queijo', 'derivado'].includes(d.cat) ? () => ir('receita', d.pid) : undefined);
  },
  async entrada(f) {
    const { id } = aqui(), p = app.E.produtos.get(id);
    const qtd = precisaNumero(f, 'qtd', tipoQtd(p)); if (qtd == null) return;
    const d = { pid: id, qtd, origem: f.elements.origem.value };
    if (d.origem === 'compra') {
      d.valor = precisaNumero(f, 'valor', 'dinheiro'); if (d.valor == null) return;
      d.forma = f.elements.forma.value; d.fornecedor = f.elements.fornecedor.value.trim();
      // Nome novo vira fornecedor cadastrado.
      if (d.fornecedor && !compras.lojas().some((l) => simples(l.nome) === simples(d.fornecedor))) await lancar('loja', { fid: banco.novoId(), nome: d.fornecedor, tel: '' });
      if (d.forma === 'depois' && f.elements.vence.value) d.vence = f.elements.vence.value;
    }
    if (await lancar('entrada', d, `Entrou ${quantia(qtd, p.un)}`)) concluir();
  },
  async retirada(f) {
    const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
    let motivo = f.elements.motivo.value;
    if (motivo === 'novo') { motivo = f.elements.novoMotivo.value.trim(); if (!motivo) return torrada('Escreva a categoria.'); await cadastro.criarNaLista('motivo', motivo); }
    const dia = f.elements.dia.value, obs = f.elements.obs.value.trim();
    if (await lancar('retirada', { valor, forma: f.elements.forma.value, ...(motivo && { motivo }), ...(obs && { obs }), ...(dia && dia !== diaLocal() && { dia }) }, 'Retirada anotada')) concluir();
  },
  async despesa(f) {
    const descricao = f.elements.descricao.value.trim(); if (!descricao) return;
    const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
    const extra = !f.elements.dia.closest('[data-so]').hidden, dia = extra ? f.elements.dia.value : '';
    const atividade = f.elements.area.value === 'sitio' ? f.elements.atividade.value : '', meses = extra ? Number(f.elements.meses.value) : 0;
    if (await lancar('despesa', { descricao, valor, area: f.elements.area.value, ...(atividade && { atividade }), ...(meses && { meses }), forma: f.elements.forma.value, ...(dia && dia !== diaLocal() && { dia }) }, 'Despesa lançada')) concluir();
  },
};

// Segurar meio segundo sobre uma pessoa abre as opções.
let relogioSegurar = null, segurou = false, onde = null;
const soltar = () => clearTimeout(relogioSegurar);
document.addEventListener('pointerdown', (ev) => {
  soltar(); segurou = false;
  const b = ev.target.closest('[data-segurar], .fichas label'); if (!b) return;
  onde = [ev.clientX, ev.clientY];
  relogioSegurar = setTimeout(() => { segurou = b.dataset.segurar ? (b.dataset.segurar.includes(':') ? segurar.opcoes(b.dataset.segurar) : pessoas.ACOES.opcoesPessoa(b.dataset.segurar)) : cadastro.segurarOpcao(b); if (segurou) navigator.vibrate?.(15); }, 500);
});
document.addEventListener('pointermove', (ev) => { if (onde && Math.hypot(ev.clientX - onde[0], ev.clientY - onde[1]) > 10) soltar(); });
for (const e of ['pointerup', 'pointercancel', 'scroll']) addEventListener(e, soltar, { passive: true });
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('[data-segurar], .fichas label')) ev.preventDefault(); });
// O toque que sobra depois de segurar não pode apertar nada.
document.addEventListener('click', (ev) => { if (segurou) { segurou = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
document.addEventListener('change', () => resumirEscolhas());
// Mostra quanto sobra para a loja enquanto a pessoa preenche os destinos.
for (const e of ['input', 'change']) document.addEventListener(e, (ev) => {
  const f = ev.target.form, p = f && $('[data-loja]', f); if (!p) return;
  const n = (nome) => (f.elements[nome].closest('[data-so]')?.hidden ? 0 : lerNumero(f.elements[nome].value, 'peso') || 0);
  const saiu = n('casa') + n('fora'), sobra = n('qtd') - saiu;
  p.lastElementChild.textContent = !saiu ? 'tudo' : sobra < 0 ? 'passou do total' : `${(sobra / 1000).toLocaleString('pt-BR')} ${p.dataset.loja}`;
});
new MutationObserver(() => resumirEscolhas($('#folha'))).observe($('#folha'), { childList: true, subtree: true });
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-a]');
  if (b && ACOES[b.dataset.a]) ACOES[b.dataset.a](b);
});
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-mais]'); if (!t) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const b = t.closest('[data-segurar], .fichas label');
  if (!b.dataset.segurar) return void cadastro.segurarOpcao(b);
  if (b.dataset.segurar.includes(':')) segurar.opcoes(b.dataset.segurar); else pessoas.ACOES.opcoesPessoa(b.dataset.segurar);
}, true);
segurar.ligar(ACOES);
Object.assign(ACOES, segurar.ACOES);
Object.assign(TELAS, promo.TELAS, cadastro.TELAS);
Object.assign(ACOES, cadastro.ACOES, rebanho.ACOES, perfil.ACOES, {
  async leitePorVaca() { await lancar('config', { leitePorVaca: !app.E.config.leitePorVaca }, 'Ajuste salvo'); },
  senhaMembro(b) { const m = banco.equipe.find((x) => x.user_id === b.dataset.id); perfil.trocarSenha(m.user_id, m.nome); },
  emailMembro(b) { const m = banco.equipe.find((x) => x.user_id === b.dataset.id); perfil.trocarEmail(m.user_id, m.email, m.nome); },
});
Object.assign(TELAS, rebanho.TELAS, equipe.TELAS, pessoas.TELAS, grupos.TELAS, mensagem.TELAS, hojeDia.TELAS, linkPedido.TELAS);
Object.assign(ACOES, linkPedido.ACOES, { assistente: () => assistente.abrir() });
Object.assign(FORMULARIOS, linkPedido.FORMULARIOS);
Object.assign(ACOES, hojeDia.ACOES);
Object.assign(FORMULARIOS, mensagem.FORMULARIOS);
Object.assign(ACOES, grupos.ACOES);
Object.assign(FORMULARIOS, grupos.FORMULARIOS);
Object.assign(ACOES, pessoas.ACOES);
// Perfil e ajustes são uma página só, aberta pela foto no canto.
const ajustes = TELAS.ajustes;
delete TELAS.ajustes;
TELAS.perfil = () => {
  const p = perfil.TELAS.perfil(), gente = banco.temNuvem && banco.situacao.sessao ? pessoas.listaPessoas() : '';
  return { ...p, corpo: p.corpo.replace('<!--pessoas-->', gente) + ajustes().corpo };
};
Object.assign(FORMULARIOS, cadastro.FORMULARIOS);
Object.assign(ACOES, promo.ACOES, sitio.ACOES, compras.ACOES, analise.ACOES, prazoFiado.ACOES, valer.ACOES, encomendas.ACOES, tarefas.ACOES, equipe.ACOES, insumo.ACOES, avisosPush.ACOES);
Object.assign(FORMULARIOS, sitio.FORMULARIOS, compras.FORMULARIOS, valer.FORMULARIOS, encomendas.FORMULARIOS, tarefas.FORMULARIOS, equipe.FORMULARIOS, insumo.FORMULARIOS);
document.addEventListener('input', (ev) => {
  const c = ev.target;
  if (c.name === 'valor' && c.form?.querySelector('.troco')) {
    const v = lerNumero(c.value, 'dinheiro'), troco = v == null ? null : v - totalCarrinho();
    c.form.querySelector('.troco').textContent = troco == null ? '' : troco < 0 ? `Faltam ${reais(-troco)}` : `Troco: ${reais(troco)}`;
  }
  if (!c.classList.contains('busca')) return;
  app.busca[c.dataset.chave] = c.value;
  filtrar(c.closest('dialog') || document);
});
let ocupado = false;
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (ocupado) return;
  ocupado = true;
  const soltar = ocupar(ev.target, ev.submitter);
  try { await FORMULARIOS[ev.target.dataset.f]?.(ev.target, aqui()); } finally { ocupado = false; soltar(); }
});
document.addEventListener('change', async (ev) => {
  const c = ev.target;
  if (c.name === 'periodo') { periodo = c.value; desenhar(); }
  if (c.name === 'periodoClientes') { analise.ACOES.periodoClientes(c.value); desenhar(); }
  if (c.name === 'ordemValer') { valer.escolherOrdem(c.value); desenhar(); }
  if (c.name === 'qualFecho') { prazoFiado.escolherFecho(c.value); desenhar(); }
  if (c.name === 'periodoLucro') { periodoLucro = c.value; desenhar(); }
  if (c.name === 'cat' && c.form) c.form.dataset.escolheu = '1';
  if (c.name === 'origem' && $('[data-so=origem]')) $('[data-so=origem]').hidden = c.value !== 'fora';
  if (c.name === 'fid' && $('[data-so=fid]')) $('[data-so=fid]').hidden = c.value !== 'novo';
  if (c.name === 'cat' && $('[data-so=cat]')) $('[data-so=cat]').hidden = c.value !== 'nova';
  if (c.name === 'especie' && $('[data-so=especie]')) $('[data-so=especie]').hidden = c.value !== 'novo';
  for (const n of ['gbicho', 'avtipo']) if (c.name === n && $(`[data-so=${n}]`)) $(`[data-so=${n}]`).hidden = c.value !== 'novo';
  if (c.name === 'motivo' && $('[data-so=motivo]')) $('[data-so=motivo]').hidden = c.value !== 'novo';
  if (c.name === 'lote' && $('[data-so=grupo]')) $('[data-so=grupo]').hidden = c.value !== 'grupo';
  if (c.name === 'veio' && c.form) { $('[data-so=parceiro]').hidden = c.value !== 'parceiro'; const s = $('[data-so=doSitio]'); if (s) s.hidden = c.value === 'parceiro'; }
  if (c.name === 'destino') $(`[data-so=${c.value}]`, c.form).hidden = !c.checked;
  if (c.name === 'turno' && c.form) for (const v of $$('[name=vaca]', c.form)) v.checked = v.dataset[c.value] === '1';
  if (c.dataset.abre) $(`[data-so="${c.dataset.abre}"]`, c.form).hidden = !c.checked;
  if (c.name === 'area' && c.form && $('[data-so=atividade]', c.form)) $('[data-so=atividade]', c.form).hidden = c.value !== 'sitio';
  if (c.name === 'forma' && c.form && $('[data-so=vence]', c.form)) $('[data-so=vence]', c.form).hidden = !['depois', 'fiado'].includes(c.value);
  if (c.name === 'comprador' && $('[data-so=compradorNovo]')) $('[data-so=compradorNovo]').hidden = c.value !== 'novo';
  if (c.name === 'parceiro' && $('[data-so=parceiroNovo]')) $('[data-so=parceiroNovo]').hidden = c.value !== 'novo';
  if (c.name === 'rep' && c.form) mostrarRepetir(c);
  if (c.name === 'foto' || c.name === 'fotoCamera') for (const x of c.closest('.duas').querySelectorAll('input')) x.parentElement.classList.toggle('tem', x === c && c.files.length > 0);
  if (c.name === 'repetir' && $('[data-so=outra]')) $('[data-so=outra]').hidden = c.value !== 'outra';
  if (c.name === 'origem' && $('[data-so=compra]')) $('[data-so=compra]').hidden = c.value !== 'compra';
  if (c.dataset.a === 'foto' && c.files[0]) await perfil.escolherFoto(c.files[0]);
  if (c.dataset.a === 'restaurar' && c.files[0]) {
    try { const n = await banco.importar(JSON.parse(await c.files[0].text())); torrada(n ? `${n} lançamentos trazidos` : 'Já estava tudo aqui'); }
    catch { torrada('Esse arquivo não é uma cópia do app.'); }
  }
});
$('#folha').addEventListener('close', () => { delete app.busca.quem; });

function aoMudar(dadosMudaram) {
  if (dadosMudaram) {
    app.E = calcular([...banco.lancamentos.values()].filter((l) => l.enviado !== 2));
    for (const pid of carrinho.keys()) if (!coisa(pid)) carrinho.delete(pid);
  }
  // Não redesenha por cima de quem está digitando.
  const digitando = $('main form') || document.activeElement?.classList.contains('busca');
  if (digitando || !dadosMudaram && !banco.situacao.precisaEntrar) desenharSinal(); else desenhar();
}

let diaNaTela = diaLocal();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || diaNaTela === diaLocal()) return;
  diaNaTela = diaLocal(); aoMudar(true);
});
// Link de "esqueci a senha" e mensagem compartilhada pelo WhatsApp (Android).
function chegouDeFora() {
  const volta = new URLSearchParams(location.hash.slice(1)), texto = new URLSearchParams(location.search).get('texto');
  if (volta.get('type') !== 'recovery' && !texto) return;
  history.replaceState(history.state, '', location.pathname);
  if (texto) { if (podeTela('mensagem') && banco.ativo()) mensagem.receber(texto); return; }
  folha(`<h2>Senha nova</h2>${equipe.senha('senha', 'Senha nova (6 ou mais)', 'minlength="6" autocomplete="new-password"')}${equipe.senha('repete', 'Escreva a senha de novo', 'minlength="6" autocomplete="new-password"')}<button class="botao">Salvar</button>`, async (f) => {
    const nova = equipe.verificarSenhas(f); if (!nova) return;
    try { await banco.senhaPeloLink(volta.get('access_token'), nova); fechar(); torrada('Senha trocada. Entre com ela.'); } catch (e) { torrada(e.message); }
  });
}

ligarVoz(torrada);
try {
  ligarCampos();
  await banco.abrir(aoMudar);
  app.E = calcular([...banco.lancamentos.values()].filter((l) => l.enviado !== 2));
  if ((app.previa || banco.demo) && !banco.lancamentos.size) await banco.importar(globalThis.EXEMPLO());
  retomarCarrinho();
  desenhar(true);
  chegouDeFora();
} catch (e) {
  console.error(e);
  $('main').innerHTML = '<div class="carta erro-caixa"><h2>O app não conseguiu abrir os dados</h2><p>Feche e abra de novo. Se continuar, não apague o ícone: o que não foi enviado está guardado nele.</p></div>';
}
if ('serviceWorker' in navigator && raiz) {
  // Versão nova: recarrega sozinho, sem precisar fechar o app. Nunca em cima de quem está digitando.
  let jaTinha = Boolean(navigator.serviceWorker.controller), falta = false;
  const recarregar = () => { if (falta && !$('main form') && !$('#folha').open && !carrinho.size) location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { falta = jaTinha; jaTinha = true; recarregar(); });
  navigator.serviceWorker.register(`${raiz}sw.js`, { updateViaCache: 'none' }).then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { recarregar(); r.update().catch(() => {}); } });
  }).catch(console.error);
}

// Nome do produto novo já marca a categoria; quem escolher outra, fica a escolhida.
document.addEventListener('input', (e) => {
  const c = e.target, f = c.form;
  if (c.name !== 'nome' || f?.dataset.f !== 'produto' || f.dataset.escolheu || aqui().id) return;
  const radio = f.querySelector(`[name=cat][value="${cadastro.adivinhar(c.value)}"]`);
  if (radio) radio.checked = true;
  const un = /\bleite\b/i.test(c.value) && !/doce|queijo/i.test(c.value) ? 'L' : /\bovos?\b/i.test(c.value) ? 'dz' : '';
  if (un && !f.dataset.escolheuUn) f.querySelector(`[name=un][value=${un}]`).checked = true;
});
document.addEventListener('change', (e) => { if (e.target.name === 'un' && e.target.form) e.target.form.dataset.escolheuUn = 1; });

// Título grande, que encolhe quando a tela rola (como no iPhone).
addEventListener('scroll', () => $('#topo')?.classList.toggle('rolou', scrollY > (($('#topo').classList.contains('rolou')) ? 8 : 56)), { passive: true });
