// Regras do negócio, sem tela e sem rede.
// Tudo é um LANÇAMENTO que nunca muda. Estoque, dívida e lucro são sempre
// recalculados a partir deles, então um celular não apaga o que o outro fez.
// Dinheiro: centavos inteiros. Quantidade: milésimos inteiros (1 un = 1000).

import { contaProducao } from './custoConta.js';
import { extras } from './receitaConta.js';
export const FORMAS = { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão', fiado: 'Fiado', depois: 'Pagar depois' };
export const MAQUINAS = { infinitepay: 'InfinitePay', mercadopago: 'Mercado Pago' };
export const UNIDADES = { un: 'unidade', kg: 'quilo', L: 'litro', dz: 'dúzia' };

export const valorItem = (preco, qtd) => Math.round((preco * qtd) / 1000);

export function ordenar(lista) {
  return [...lista].sort((a, b) =>
    a.criado_em < b.criado_em ? -1 : a.criado_em > b.criado_em ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// Quem lança atrasado informa o dia; vale o meio-dia daquele dia.
export const quandoFoi = (l) => l.dados.dia ? new Date(`${l.dados.dia}T${l.dados.hora || '12:00'}:00`).toISOString() : l.criado_em;

export function calcular(lancamentos) {
  const lista = ordenar(lancamentos);
  const anulados = new Map();
  const distintas = new Set();
  for (const l of lista) {
    if (l.tipo === 'anula') { if (!anulados.has(l.dados.alvo)) anulados.set(l.dados.alvo, l); }
    if (l.tipo === 'distintas') distintas.add(chavePar(l.dados.a, l.dados.b));
  }

  // Cancelar uma compra cancela junto o pagamento dela.
  for (const l of lista) if (l.tipo === 'pagamento' && anulados.has(l.dados.alvo)) anulados.set(l.id, anulados.get(l.dados.alvo));
  // Cancelar uma vacina cancela o lembrete que ela criou.
  const semEfeito = new Set(lista.filter((l) => l.tipo === 'tratamento' && anulados.has(l.id)).map((l) => l.dados.tid));

  const animais = new Map(), tratamentos = [], lembretes = new Map(), lojas = new Map(), itens = new Map(), precos = new Map();
  const produtos = new Map(), clientes = new Map(), aPagar = new Map();
  const vendas = [], dinheiro = [], perdas = [], recebimentos = [];
  const encomendas = new Map();
  const tarefas = new Map();
  const categorias = new Map(), bonus = [];
  const producoes = [], contado = new Map();
  let custos = {}, config = {};
  // Venda ou produção de um dia anterior à última contagem já está dentro dela.
  const jaContado = (l, pid) => Boolean(l.dados.dia && contado.has(pid) && contado.get(pid) > l.dados.dia);
  const mov = (l, sentido, valor, forma, texto, extra = {}) =>
    dinheiro.push({ id: l.id, quando: quandoFoi(l), sentido, valor, forma, texto, ...extra });

  // Relógios de dois celulares nunca batem: os cadastros entram antes, para nada
  // que foi lançado "antes" do cadastro se perder.
  const pagar = (l) => {
    const d = l.dados, conta = aPagar.get(d.alvo);
    if (conta) { mov(l, 'saiu', conta.valor, d.forma, conta.texto, conta.despesa ? { despesa: true, area: conta.area } : {}); aPagar.delete(d.alvo); }
  };
  const pagos = new Map(); // Quando cada "Paguei" de insumo mudou pela última vez.
  const soltos = []; // Pagamentos lidos antes da conta, quando um relógio está adiantado.
  for (const { id, tipo, dados: d, autor } of lista) {
    if (anulados.has(id)) continue;
    if (tipo === 'produto' && !produtos.has(d.pid)) produtos.set(d.pid, { estoque: 0, custo: null, ativo: true, ...d });
    if (tipo === 'cliente' && !clientes.has(d.cid)) clientes.set(d.cid, { cid: d.cid, nome: d.nome, deve: 0, historico: [] });
    if (tipo === 'animal' && d.lote !== undefined && !animais.has(d.aid)) animais.set(d.aid, { qtd: 1, ativo: true, ...d });
    if (tipo === 'item' && !itens.has(d.iid)) itens.set(d.iid, { ...d });
    if (tipo === 'tarefa' && d.texto && !tarefas.has(d.tid)) tarefas.set(d.tid, { tid: d.tid, texto: d.texto, antes: d.antes || 0, data: d.data, de: d.de || '', por: d.por || autor || '', todos: !!d.todos, grupos: d.grupos || [], pessoas: d.pessoas || (d.para ? [d.para] : []), prioridade: d.prioridade, hora: d.hora || '', rep: d.rep || null, horas: d.horas || [], itens: d.itens.map((i) => typeof i === 'string' ? { nome: i, ok: false } : { nome: i.nome, ok: !!i.ok }) });
    if (tipo === 'encomenda' && d.total != null && !encomendas.has(d.eid)) encomendas.set(d.eid, { ...d, id, situacao: 'aberta' });
  }

  for (const l of lista) {
    const d = l.dados;
    if (anulados.has(l.id)) {
      // Cancelar a dívida antiga não apaga o cliente.
      if (l.tipo === 'cliente' && d.deveAntes) clientes.set(d.cid, { deve: 0, historico: [], ...clientes.get(d.cid), ...d });
      continue;
    }
    const p = d.pid && produtos.get(d.pid);
    switch (l.tipo) {
      case 'produto': {
        const antes = p || { pid: d.pid, estoque: 0, custo: null, ativo: true };
        const novo = { ...antes, ...d };
        if (d.custo === undefined) novo.custo = antes.custo;
        produtos.set(d.pid, novo);
        break;
      }
      case 'cliente':
        clientes.set(d.cid, { deve: 0, historico: [], ...clientes.get(d.cid), ...d });
        if (d.deveAntes) { // Dívida que já estava no caderno. Não conta como venda.
          const c = clientes.get(d.cid);
          c.deve += d.deveAntes;
          c.historico.push({ id: l.id, quando: l.criado_em, tipo: 'antes', valor: d.deveAntes });
        }
        break;
      case 'encomenda': {
        const e = encomendas.get(d.eid), nome = () => clientes.get(e.cid)?.nome || 'cliente';
        if (d.muda) { if (e?.situacao === 'aberta') Object.assign(e, d.muda); }
        else if (d.total != null) { if (d.sinal) mov(l, 'entrou', d.sinal, d.forma, `Sinal de ${nome()}`); }
        else if (e?.situacao === 'aberta' && d.situacao === 'cancelada') {
          e.situacao = 'cancelada';
          if (d.devolveu && e.sinal) mov(l, 'saiu', e.sinal, d.forma, `Devolvi o sinal de ${nome()}`);
        }
        break;
      }
      case 'venda': {
        const pedido = d.eid && encomendas.get(d.eid);
        if (pedido?.situacao === 'entregue') break; // Os dois marcaram "Entreguei": vale a primeira.
        if (pedido) pedido.situacao = 'entregue';
        const falta = d.total - (d.sinal || 0); // O sinal já entrou no caixa na encomenda.
        const itens = d.itens.map((i) => {
          if (i.animal) { // Animal vendido pela loja sai do sítio na mesma venda.
            const a = animais.get(i.pid);
            if (a && (a.lote || !a.saiu)) { a.qtd -= i.qtd / 1000; if (!a.lote && a.qtd <= 0) a.saiu = 'vendeu'; }
          }
          const prod = produtos.get(i.pid);
          if (prod && !jaContado(l, i.pid)) prod.estoque -= i.qtd;
          return { ...i, custo: prod ? prod.custo : null };
        });
        vendas.push({ ...l, itens, quando: quandoFoi(l) });
        if (d.forma === 'fiado') {
          const c = clientes.get(d.cid);
          if (c) { c.deve += falta; c.historico.push({ id: l.id, quando: quandoFoi(l), tipo: 'venda', valor: falta, vence: d.vence }); }
        } else if (falta || !d.sinal) mov(l, 'entrou', falta, d.forma, 'Venda', { maquina: d.maquina });
        break;
      }
      case 'recebimento': {
        const c = clientes.get(d.cid);
        recebimentos.push(l);
        if (c) { c.deve -= d.valor; c.historico.push({ id: l.id, quando: quandoFoi(l), tipo: 'recebimento', valor: d.valor }); }
        mov(l, 'entrou', d.valor, d.forma, `Fiado de ${c ? c.nome : 'cliente'}`, { maquina: d.maquina });
        break;
      }
      case 'entrada': {
        if (p) {
          if (d.origem === 'compra' && d.qtd > 0) {
            const custoNovo = (d.valor * 1000) / d.qtd;
            // Custo médio: mistura o que já tinha com o que chegou.
            p.custo = p.custo == null || p.estoque <= 0
              ? custoNovo
              : (p.custo * p.estoque + custoNovo * d.qtd) / (p.estoque + d.qtd);
          }
          p.estoque += d.qtd;
        }
        if (d.origem === 'compra') {
          const texto = `Compra: ${p ? p.nome : 'produto'}${d.fornecedor ? ` (${d.fornecedor})` : ''}`;
          if (d.forma === 'depois') aPagar.set(l.id, { id: l.id, quando: l.criado_em, valor: d.valor, texto, vence: d.vence });
          else mov(l, 'saiu', d.valor, d.forma, texto);
        }
        break;
      }
      case 'pagamento': {
        // Se os dois marcarem a mesma conta como paga, vale só a primeira.
        if (aPagar.has(d.alvo)) pagar(l); else soltos.push(l);
        break;
      }
      case 'conta':
        aPagar.set(l.id, { id: l.id, quando: l.criado_em, valor: d.valor, texto: d.descricao, vence: d.vence, despesa: true, area: d.area });
        break;
      case 'categoria': categorias.set(`${d.grupo}:${d.chave}`, { ...categorias.get(`${d.grupo}:${d.chave}`), ...d }); break;
      case 'bonus': bonus.push({ ...d, id: l.id, quando: quandoFoi(l) }); break;
      case 'custos': if (d.chave) custos[d.chave] = d; break;
      case 'config': config = { ...config, ...d }; break;
      case 'producao': {
        const uso = d.usoPid && produtos.get(d.usoPid);
        if (p && !jaContado(l, d.pid)) p.estoque += d.qtd;
        if (uso && !jaContado(l, d.usoPid)) uso.estoque -= d.usoQtd || 0;
        producoes.push({ ...d, id: l.id, quando: quandoFoi(l), autor: l.autor });
        break;
      }
      case 'ajuste':
        if (p) {
          // Contagem vale pelo número contado: se os dois contarem igual, não soma duas vezes.
          if (d.motivo === 'contagem' && d.total != null) { p.estoque = d.total; contado.set(d.pid, diaLocal(new Date(l.criado_em))); }
          else if (!jaContado(l, d.pid)) p.estoque += d.delta;
          if (d.motivo === 'perda') perdas.push({ quando: l.criado_em, pid: d.pid, qtd: -d.delta, custo: p.custo });
        }
        break;
      // Dinheiro tirado para uso pessoal: sai do caixa, mas não é gasto do negócio.
      case 'retirada':
        mov(l, 'saiu', d.valor, d.forma, `Retirada: ${d.motivo || 'sem categoria'}${d.obs ? ` (${d.obs})` : ''}`, { retirada: d.motivo || 'Sem categoria', obs: d.obs });
        break;
      case 'despesa':
        mov(l, 'saiu', d.valor, d.forma, d.descricao, { despesa: true, area: d.area, atividade: d.atividade, meses: d.meses });
        for (const c of d.chegou || []) { // Compra do sítio que repõe o que se acompanha em casa.
          const item = itens.get(c.iid), hoje = diaLocal(new Date(l.criado_em));
          if (item?.tem != null) itens.set(c.iid, { ...item, tem: sobra(item, hoje).qtd + c.qtd, contado: hoje });
        }
        break;
      case 'animal': { // A quantidade inicial já entrou no cadastro; não zera o que nasceu ou saiu.
        const { qtd, ...resto } = d;
        animais.set(d.aid, { qtd: qtd ?? 1, ativo: true, ...d, ...animais.get(d.aid), ...resto });
        break;
      }
      case 'animal_mov': {
        const a = animais.get(d.aid);
        // Bicho único só sai uma vez, mesmo que os dois lancem.
        if (!a || (!a.lote && a.saiu)) break;
        a.qtd += d.delta;
        if (!a.lote && a.qtd <= 0) a.saiu = d.motivo;
        if (d.valor) {
          if (d.motivo === 'vendeu') mov(l, 'entrou', d.valor, d.forma, `Venda de ${a.nome}`, { area: 'sitio', animal: true });
          else mov(l, 'saiu', d.valor, d.forma, `Compra de ${a.nome}`, { despesa: true, area: 'sitio' });
        }
        break;
      }
      case 'tratamento':
        tratamentos.push({ ...d, id: l.id, autor: l.autor });
        break;
      case 'lembrete':
        if (!semEfeito.has(d.de)) lembretes.set(d.rid, { ...lembretes.get(d.rid), ...d });
        break;
      case 'tarefa': { // Cada toque muda só o seu pedaço, para um celular não desfazer o do outro.
        const t = tarefas.get(d.tid);
        if (!t || d.texto) break;
        if (d.marca && t.itens[d.marca.n]) t.itens[d.marca.n].ok = d.marca.ok;
        for (const nome of d.mais || []) t.itens.push({ nome, ok: false });
        if (d.nome) t.texto = d.nome;
        if (d.fez) { t.ultima = { por: l.autor, em: l.criado_em }; for (const i of t.itens) i.ok = false; } // Repetida: a lista começa de novo.
        if (d.feito !== undefined) { t.feitoPor = l.autor; t.feitoEm = l.criado_em; }
        for (const k of ['data', 'hora', 'antes', 'rep', 'horas', 'prioridade', 'feito', 'apagada', 'arquivado']) if (d[k] !== undefined) t[k] = d[k];
        break;
      }
      case 'loja':
        lojas.set(d.fid, { ...lojas.get(d.fid), ...d });
        break;
      case 'item':
        if (d.custoPreco > 0 && pagos.get(d.iid)?.valor !== `${d.custoPreco}/${d.custoTam}`) pagos.set(d.iid, { valor: `${d.custoPreco}/${d.custoTam}`, quando: l.criado_em });
        itens.set(d.iid, { ...itens.get(d.iid), ...d });
        break;
      case 'preco': // Vale o último preço anotado de cada item em cada loja.
        precos.set(`${d.iid}|${d.fid}`, { ...d, quando: l.criado_em });
        break;
    }
  }

  soltos.forEach(pagar);
  for (const [iid, x] of pagos) { const i = itens.get(iid); if (i) itens.set(iid, { ...i, custoEm: x.quando }); }

  for (const p of produtos.values()) p.estoque = Math.round(p.estoque * 1000) / 1000;
  for (const [rid, x] of lembretes) {
    if (!x.texto) { lembretes.delete(rid); continue; } // Sobrou de uma vacina cancelada.
    // Parto de quem saiu do sítio, ou de uma cobertura que foi substituída.
    if (x.secar) { const a = animais.get(x.aids[0]); if (!a || a.saiu || a.fase === 'seca' || a.prenhe?.secarRid !== rid) x.feito = true; }
    if (x.parto) { const a = animais.get(x.aids[0]); if (!a || a.saiu || a.prenhe?.rid !== rid) x.feito = true; }
  }
  for (const a of animais.values()) if (a.saiu) a.prenhe = null;

  // Produto do sítio passa a custar o que se gasta para produzir.
  const daConta = contaProducao({ dinheiro, producoes, produtos, config, itens, precos }).custos;
  for (const [pid, custo] of daConta) { const p = produtos.get(pid); if (p) p.custo = custo; }
  // Produto vendido antes de ter custo usa o custo que foi cadastrado depois.
  // Embalagem, etiqueta e viagem somam no custo; o queijo já somou na conta da produção.
  for (const p of produtos.values()) {
    const mais = p.custo == null ? 0 : extras({ config, itens, precos }, p.pid).total;
    p.base = p.custo;
    if (mais && !daConta.has(p.pid)) p.custo += mais;
  }
  const custoFinal = (pid) => produtos.get(pid)?.custo ?? null;
  for (const v of vendas) for (const i of v.itens) if (i.custo == null) i.custo = custoFinal(i.pid);
  for (const x of perdas) if (x.custo == null) x.custo = custoFinal(x.pid);

  return { categorias, bonus, config, tarefas, encomendas, custos, produtos, clientes, producoes, vendas, dinheiro, perdas, aPagar, anulados, animais, tratamentos, lembretes, lojas, itens, precos,
    parecidos: acharParecidos([...vendas, ...recebimentos,
      ...lista.filter((l) => l.tipo === 'animal_mov' && !anulados.has(l.id) && animais.get(l.dados.aid)?.lote)], distintas), historico: lista };
}

const chavePar = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// Mesma venda (ou mesmo recebimento) lançada por DUAS pessoas em até 15 minutos.
function acharParecidos(lista, distintas) {
  const assinatura = (l) => l.tipo === 'venda'
    ? `v|${l.dados.dia || ''}|${l.dados.total}|${l.dados.cid || ''}|${l.dados.itens.map((i) => `${i.pid}:${i.qtd}`).sort().join(',')}`
    : l.tipo === 'animal_mov' ? `a|${l.dados.aid}|${l.dados.delta}|${l.dados.motivo}|${l.dados.valor || ''}`
    : `r|${l.dados.valor}|${l.dados.cid}`;
  const grupos = new Map(), pares = [];
  for (const l of ordenar(lista)) {
    const chave = assinatura(l);
    const grupo = grupos.get(chave) || [];
    for (let i = grupo.length - 1; i >= 0; i--) { // Do mais novo para trás: só os últimos 15 minutos.
      const o = grupo[i];
      if (Date.parse(l.criado_em) - Date.parse(o.criado_em) > 15 * 60000) break;
      // "depois" é sempre a mesma nos dois celulares: se ambos responderem, anulam a mesma.
      if (o.autor !== l.autor && !distintas.has(chavePar(o.id, l.id))) pares.push({ antes: o, depois: l });
    }
    grupo.push(l);
    grupos.set(chave, grupo);
  }
  return pares;
}

export function resumo(estado, desde, ate) {
  const dentro = (q) => { const t = Date.parse(q); return t >= desde && t < ate; };
  const r = { vendeuAnimais: 0, vendeu: 0, custo: 0, perdas: 0, despesasLoja: 0, despesasSitio: 0, entrou: 0, saiu: 0,
    formas: {}, semCusto: new Set(), ranking: [], numVendas: 0 };
  const rank = new Map();
  for (const v of estado.vendas) {
    if (!dentro(v.quando)) continue;
    r.numVendas++;
    r.vendeu += v.dados.total;
    for (const i of v.itens) {
      const valor = valorItem(i.preco, i.qtd);
      if (i.animal) { r.vendeuAnimais += valor; continue; } // não entra no lucro da loja
      const x = rank.get(i.pid) || { pid: i.pid, qtd: 0, valor: 0, custo: 0, custoCompleto: true };
      x.qtd += i.qtd; x.valor += valor;
      if (i.custo == null) { r.semCusto.add(i.pid); x.custoCompleto = false; }
      else { const c = (i.custo * i.qtd) / 1000; r.custo += c; x.custo += c; }
      rank.set(i.pid, x);
    }
  }
  for (const p of estado.perdas) if (dentro(p.quando) && p.custo != null) r.perdas += (p.custo * p.qtd) / 1000;
  for (const m of estado.dinheiro) {
    if (!dentro(m.quando)) continue;
    r[m.sentido] += m.valor;
    if (m.animal) r.animais = (r.animais || 0) + m.valor;
    if (m.retirada) r.retiradas = (r.retiradas || 0) + m.valor;
    if (m.despesa) r[m.area === 'sitio' ? 'despesasSitio' : 'despesasLoja'] += m.valor;
    if (m.sentido === 'entrou') {
      const k = m.forma === 'cartao' ? `cartao:${m.maquina || ''}` : m.forma;
      r.formas[k] = (r.formas[k] || 0) + m.valor;
    }
  }
  r.custo = Math.round(r.custo); r.perdas = Math.round(r.perdas);
  // Taxa da maquininha em centésimos de por cento (2,49% = 249). Sem taxa cadastrada, não desconta.
  r.taxas = Math.round(estado.dinheiro.filter((m) => dentro(m.quando) && m.sentido === 'entrou' && m.forma === 'cartao' && !m.animal)
    .reduce((s, m) => s + (m.valor * (estado.config.taxas?.[m.maquina] || 0)) / 10000, 0));
  r.lucro = r.vendeu - r.vendeuAnimais - r.custo - r.perdas - r.despesasLoja - r.taxas;
  r.margem = r.vendeu > r.vendeuAnimais ? r.lucro / (r.vendeu - r.vendeuAnimais) : null;
  r.ranking = [...rank.values()].sort((a, b) => b.valor - a.valor);
  return r;
}

// "12,50" "12.50" "1.234,56". Em dinheiro, "1.500" é mil e quinhentos; em peso, é um quilo e meio.
export function lerNumero(texto, tipo = 'dinheiro') {
  let t = String(texto ?? '').replace(/[R$\s]/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (tipo === 'dinheiro' && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return null;
  return Math.round(Number(t) * (tipo === 'dinheiro' ? 100 : 1000));
}
export const reais = (c) => (Math.round(c) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// Dúzia quebrada vira ovo: 1 ovo não é "0,083 dz".
export const quantia = (q, un) => {
  if (un === 'dz' && q % 1000) { const n = Math.round(q * 12 / 1000); return `${n.toLocaleString('pt-BR')} ${Math.abs(n) === 1 ? 'ovo' : 'ovos'}`; }
  return `${(q / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${un}`;
};

// Onde comprar: o total é em embalagens fechadas (10 kg em saco de 25 kg = 1 saco).
export function cotar(estado, iid, qtd) {
  return [...estado.precos.values()]
    .filter((p) => p.iid === iid && p.preco > 0 && p.tam > 0 && estado.lojas.get(p.fid)?.ativo !== false && estado.lojas.has(p.fid))
    .map((p) => ({ ...p, pacotes: Math.ceil(qtd / p.tam), total: Math.ceil(qtd / p.tam) * p.preco }))
    .sort((a, b) => a.total - b.total || a.preco / a.tam - b.preco / b.tam);
}

// Datas sem hora ("2026-12-31") são do calendário local.
export const diaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function somarDias(dia, n) { const [a, m, d] = dia.split('-').map(Number); return diaLocal(new Date(a, m - 1, d + n)); }
export const maisDias = (dia, n) => new Date(Date.parse(dia) + n * 86400000).toISOString().slice(0, 10);

// O que o cliente ainda deve, compra por compra. O pagamento quita primeiro o que vence antes.
export function emAberto(c) {
  let pago = c.historico.reduce((s, h) => s + (h.tipo === 'recebimento' ? h.valor : 0), 0);
  const ordem = (h) => h.vence || diaLocal(new Date(h.quando));
  return c.historico.filter((h) => h.tipo !== 'recebimento').sort((a, b) => ordem(a).localeCompare(ordem(b))).flatMap((h) => {
    const usa = Math.min(pago, h.valor); pago -= usa;
    return h.valor > usa ? [{ ...h, resta: h.valor - usa }] : [];
  });
}

// Compras fiado quitadas até o vencimento, e as que passaram da data.
export function pontualidade(c, hoje = diaLocal()) {
  const pagamentos = c.historico.filter((h) => h.tipo === 'recebimento').sort((a, b) => a.quando.localeCompare(b.quando));
  const dia = (h) => diaLocal(new Date(h.quando));
  let total = 0, pago = 0, n = 0, emDia = 0, atrasou = 0;
  for (const h of c.historico.filter((x) => x.tipo !== 'recebimento').sort((a, b) => (a.vence || dia(a)).localeCompare(b.vence || dia(b)))) {
    total += h.valor;
    while (pago < total && n < pagamentos.length) pago += pagamentos[n++].valor;
    if (!h.vence) continue;
    const quitou = pago >= total ? dia(pagamentos[n - 1]) : null;
    if (quitou && quitou <= h.vence) emDia++; else if (quitou || h.vence < hoje) atrasou++;
  }
  return { emDia, atrasou };
}

// Período que fecha no dia escolhido (0 = último dia do mês), contendo `hoje`.
export function ciclo(fecha, hoje = diaLocal()) {
  const [a, m] = hoje.split('-').map(Number);
  const no = (mes) => new Date(Date.UTC(a, mes, fecha || 0)).toISOString().slice(0, 10); // mes: 0 = janeiro
  const este = no(fecha ? m - 1 : m);
  const ate = hoje <= este ? este : no(fecha ? m : m + 1);
  const antes = hoje <= este ? no(fecha ? m - 2 : m - 1) : este;
  return [maisDias(antes, 1), ate];
}

export function diasAte(dia, hoje = diaLocal()) { return Math.round((Date.parse(dia) - Date.parse(hoje)) / 86400000); }

// Quanto ainda tem em casa, descontando o gasto por dia desde a contagem.
export function sobra(item, hoje = diaLocal()) {
  if (item.tem == null) return null;
  const resta = Math.max(0, item.tem - (item.porDia || 0) * Math.max(0, -diasAte(item.contado || hoje, hoje)));
  return { qtd: resta, dias: item.porDia > 0 ? Math.floor(resta / item.porDia) : null };
}

// Duração média da gestação, só para lembrar. Quem confirma é o veterinário.
export const GESTACAO = { bovino: 283, porco: 114, cavalo: 340 };

// Um caminho (produzir, comprar, fazer) num mês. Dinheiro em centavos, quantidades em milésimos.
export function contaCaminho(d) {
  if (!(d.qtd > 0) || !(d.preco > 0)) return null;
  const n = d.qtd / 1000;
  const fixos = ['racao', 'remedio', 'funcionario', 'outros'].reduce((s, k) => s + (d[k] || 0), 0);
  const leite = ((d.porUn || 0) / 1000) * (d.custoLitro || d.precoLitro || 0);
  const custo = fixos / n + (d.compra || 0) + (d.insumos || 0) + leite;
  const ganho = (d.preco - custo) * n;
  return { custo: Math.round(custo), sobra: Math.round(d.preco - custo), ganho: Math.round(ganho), margem: (d.preco - custo) / d.preco,
    porHora: d.horas > 0 ? Math.round((ganho * 1000) / d.horas) : null, meses: d.invest > 0 && ganho > 0 ? Math.ceil(d.invest / ganho) : null };
}
