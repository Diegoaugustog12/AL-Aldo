// Análise: margem de cada produto, melhores clientes e a conta do leite e do queijo.
import { resumo, contaLeite, diaLocal, quantia, reais } from './nucleo.js';
import { app, esc, icone, fichas, grupo, campo, num, emTexto, categoria, precisaNumero, lancar, lancarVarios, torrada, folha, fechar } from './comum.js';

export function intervalo(qual) {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const amanha = new Date(a); amanha.setDate(a.getDate() + 1);
  if (qual === 'semana') { const i = new Date(a); i.setDate(a.getDate() - 6); return [+i, +amanha]; }
  if (qual === 'mes') return [+new Date(a.getFullYear(), a.getMonth(), 1), +new Date(a.getFullYear(), a.getMonth() + 1, 1)];
  if (qual === 'passado') return [+new Date(a.getFullYear(), a.getMonth() - 1, 1), +new Date(a.getFullYear(), a.getMonth(), 1)];
  if (qual === 'tudo') return [0, +amanha];
  return [+a, +amanha];
}
let periodoClientes = 'mes';
const ativos = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false);
const pct = (x) => `${Math.round(x * 100)}%`;
function meta() {
  try { return Number(localStorage.getItem('sitio-meta')) || 30; } catch { return 30; }
}

export const TELAS = {
  margens() {
    const alvo = meta(), mes = new Map(resumo(app.E, ...intervalo('mes')).ranking.map((x) => [x.pid, x]));
    const linhas = ativos().filter((p) => p.preco > 0).map((p) => {
      const v = mes.get(p.pid), margem = p.custo == null ? null : (p.preco - p.custo) / p.preco;
      return { p, margem, vendeu: v?.qtd || 0, ganhou: v && v.custoCompleto ? v.valor - v.custo : null };
    }).sort((a, b) => (b.ganhou || 0) - (a.ganhou || 0) || (b.margem || 0) - (a.margem || 0));
    const bloco = (titulo, itens, classe) => itens.length ? `<h2 class="titulo-grupo">${titulo}</h2>${itens.map(({ p, margem, vendeu, ganhou }) => `<div class="carta ${classe}">
      <div class="linha"><b>${esc(p.nome)}</b><b>${margem == null ? '?' : pct(margem)}</b></div>
      ${margem == null ? '<span class="apoio">Falta o custo para calcular.</span>' : `<div class="linha apoio"><span>Ganha por ${p.un}</span><span>${reais(p.preco - p.custo)}</span></div>`}
      <div class="linha apoio"><span>Este mês: ${quantia(vendeu, p.un)}</span><span>${ganhou == null ? '' : `lucro ${reais(ganhou)}`}</span></div>
      ${margem == null ? `<button class="botao claro" data-a="ir" data-tela="produto" data-id="${p.pid}">Informar custo</button>` : ''}</div>`).join('')}` : '';
    return { titulo: 'Margem de lucro', corpo: `
      <div class="carta"><div class="linha"><span>Margem que vocês querem</span><b>${alvo}%</b></div><button class="botao claro" data-a="mudarMeta">Mudar</button></div>
      ${bloco('Abaixo da meta', linhas.filter((l) => l.margem != null && l.margem * 100 < alvo), 'urgente')}
      ${bloco('Vale a pena', linhas.filter((l) => l.margem != null && l.margem * 100 >= alvo), '')}
      ${bloco('Falta o custo', linhas.filter((l) => l.margem == null), 'aviso')}
      ${linhas.length ? '' : '<p class="apoio">Cadastre produtos com preço para ver a margem.</p>'}` };
  },

  clientes() {
    const [de, ate] = intervalo(periodoClientes), soma = new Map();
    for (const v of app.E.vendas) {
      const t = Date.parse(v.quando), cid = v.dados.cid;
      if (!cid || t < de || t >= ate) continue;
      const x = soma.get(cid) || { total: 0, fiado: 0, vezes: 0 };
      x.total += v.dados.total; x.vezes++;
      if (v.dados.forma === 'fiado') x.fiado += v.dados.total;
      soma.set(cid, x);
    }
    const lista = [...soma].sort((a, b) => b[1].total - a[1].total);
    return { titulo: 'Melhores clientes', corpo: `${fichas('periodoClientes', { mes: 'Este mês', passado: 'Mês passado', tudo: 'Tudo' }, periodoClientes)}
      ${lista.length ? `<div class="lista">${lista.map(([cid, x], i) => `<button data-a="ir" data-tela="cliente" data-id="${cid}"><span class="posicao">${i + 1}º</span><span class="nome-item">${esc(app.E.clientes.get(cid)?.nome || 'Cliente')}<small>${x.vezes} ${x.vezes === 1 ? 'compra' : 'compras'}${x.fiado ? ` · ${reais(x.fiado)} no fiado` : ''}</small></span><span class="valor">${reais(x.total)}</span></button>`).join('')}</div>` : '<p class="apoio">Nenhuma compra com nome neste período.</p>'}
      <p class="apoio">Para entrar aqui: na venda, toque em <b>Cliente</b> antes de cobrar.</p>` };
  },

  conta() {
    const [de, ate] = intervalo('mes'), c = app.E.custos || {};
    const noMes = (q) => { const t = Date.parse(q); return t >= de && t < ate; };
    const leite = ativos().find((p) => categoria(p) === 'leite'), queijos = ativos().filter((p) => categoria(p) === 'queijo');
    const q = queijos.find((p) => p.pid === c.queijo) || queijos[0];
    if (!leite || !q) return { titulo: 'Leite e queijo', corpo: '<div class="carta">Cadastre primeiro o Leite e um Queijo, com preço.</div>' };
    const feitos = app.E.producoes.filter((x) => noMes(x.quando));
    const litros = feitos.filter((x) => x.pid === leite.pid).reduce((s, x) => s + x.qtd, 0);
    const doQueijo = feitos.filter((x) => x.pid === q.pid && x.usoQtd);
    const porQueijo = c.porQueijo || (doQueijo.length ? Math.round(doQueijo.reduce((s, x) => s + x.usoQtd, 0) * 1000 / doQueijo.reduce((s, x) => s + x.qtd, 0)) : null);
    const vendido = (pid) => app.E.vendas.filter((v) => noMes(v.quando)).flatMap((v) => v.itens).filter((i) => i.pid === pid).reduce((s, i) => s + i.qtd, 0);
    const d = { ...c, litros: c.litros || litros, porQueijo, precoLeite: leite.preco, precoQueijo: q.preco };
    const r = d.litros > 0 && porQueijo > 0 ? contaLeite(d) : null;
    const dinheiro = (nome, rotulo) => campo(rotulo, nome, `${num} value="${c[nome] ? emTexto(c[nome], 100, 2) : ''}"`);
    const quadro = (titulo, custo, preco, un) => `<div class="carta ${preco - custo <= 0 ? 'urgente' : (preco - custo) / preco * 100 < meta() ? 'aviso' : ''}"><h2>${titulo}</h2>
      <div class="linha"><span>Custa fazer 1 ${un}</span><b>${reais(custo)}</b></div><div class="linha"><span>Vende por</span><b>${reais(preco)}</b></div>
      <div class="linha"><b>Sobra</b><b>${reais(preco - custo)} (${pct((preco - custo) / preco)})</b></div></div>`;
    return { titulo: 'Leite e queijo', corpo: `
      ${r ? `${quadro('Leite', r.custoLitro, leite.preco, 'litro')}${quadro(esc(q.nome), r.custoQueijo, q.preco, q.un)}
        <div class="carta"><h2>${r.extra > 0 ? 'Vale mais fazer queijo' : 'Vale mais vender o leite'}</h2>
          <p>Cada ${q.un === "kg" ? "quilo de queijo" : "queijo"} rende <b>${reais(Math.abs(r.extra))} ${r.extra > 0 ? 'a mais' : 'a menos'}</b> que vender o leite dele.</p>
          ${r.porHora == null ? '' : `<div class="linha"><span>Por hora de trabalho</span><b>${reais(r.porHora)}</b></div>`}
          <div class="linha apoio"><span>Leite vendido no mês</span><span>${quantia(vendido(leite.pid), 'L')} de ${quantia(d.litros, 'L')}</span></div>
          <div class="linha apoio"><span>Queijo vendido no mês</span><span>${quantia(vendido(q.pid), q.un)} de ${quantia(feitos.filter((x) => x.pid === q.pid).reduce((s, x) => s + x.qtd, 0), q.un)}</span></div></div>
        <button class="botao claro" data-a="usarCusto">Usar esses custos nos produtos</button>` : '<div class="carta aviso"><b>Preencha abaixo para ver a conta.</b></div>'}
      <form data-f="custos"><h2 class="titulo-grupo">Gastos de um mês com o leite e o queijo</h2>
        <p class="apoio">Gastos do sítio anotados este mês: ${reais(resumo(app.E, de, ate).despesasSitio)}</p>
        ${dinheiro('racao', 'Ração e pasto (R$)')}${dinheiro('remedio', 'Vacina e remédio (R$)')}${dinheiro('funcionario', 'Funcionário (R$)')}${dinheiro('impostos', 'Impostos (R$)')}${dinheiro('outros', 'Luz, água e outros (R$)')}
        ${campo('Litros tirados no mês', 'litros', `inputmode="decimal" value="${d.litros ? emTexto(d.litros, 1000, 0) : ''}"`)}
        ${queijos.length > 1 ? grupo('Qual queijo', fichas('queijo', Object.fromEntries(queijos.map((p) => [p.pid, p.nome])), q.pid)) : `<input type="hidden" name="queijo" value="${q.pid}">`}
        ${campo(`Litros de leite para 1 ${q.un}`, 'porQueijo', `inputmode="decimal" value="${porQueijo ? emTexto(porQueijo, 1000, 0) : ''}"`)}
        ${dinheiro('insumos', `Coalho, sal e embalagem por ${q.un} (R$)`)}
        ${campo(`Horas de trabalho por ${q.un}`, 'horas', `inputmode="decimal" value="${c.horas ? emTexto(c.horas, 1000, 0) : ''}"`)}
        <button class="botao">Calcular</button></form>` };
  },
};

export const ACOES = {
  mudarMeta() {
    folha(`<h2>Margem que vocês querem</h2>${campo('Em %', 'meta', `inputmode="numeric" required value="${meta()}"`)}<button class="botao">Salvar</button>`, (f) => {
      const v = Number(f.elements.meta.value);
      if (!(v > 0 && v < 100)) return torrada('Escreva um número de 1 a 99.');
      try { localStorage.setItem('sitio-meta', String(v)); } catch { /* sem guardar */ }
      fechar(); app.desenhar();
    });
  },
  async usarCusto() {
    const c = app.E.custos, r = c && contaLeite(c);
    if (!r) return torrada('Toque em Calcular primeiro.');
    const leite = ativos().find((p) => categoria(p) === 'leite'), q = app.E.produtos.get(c.queijo);
    await lancarVarios([{ tipo: 'produto', dados: { pid: leite.pid, nome: leite.nome, custo: r.custoLitro } }, { tipo: 'produto', dados: { pid: q.pid, nome: q.nome, custo: r.custoQueijo } }], 'Custos atualizados');
  },
  periodoClientes: (v) => { periodoClientes = v; },
};

export const FORMULARIOS = {
  async custos(f) {
    const leite = ativos().find((p) => categoria(p) === 'leite'), q = app.E.produtos.get(f.elements.queijo.value);
    const d = { queijo: q.pid, precoLeite: leite.preco, precoQueijo: q.preco, mes: diaLocal().slice(0, 7) };
    for (const [n, tipo] of [['racao', 'dinheiro'], ['remedio', 'dinheiro'], ['funcionario', 'dinheiro'], ['impostos', 'dinheiro'], ['outros', 'dinheiro'], ['insumos', 'dinheiro'], ['litros', 'peso'], ['porQueijo', 'peso'], ['horas', 'peso']]) {
      if (!f.elements[n].value.trim()) { d[n] = 0; continue; }
      d[n] = precisaNumero(f, n, tipo, 0); if (d[n] == null) return;
    }
    if (!d.litros || !d.porQueijo) return torrada('Diga os litros do mês e os litros por queijo.');
    if (await lancar('custos', d, 'Conta feita')) { app.desenhar(); scrollTo(0, 0); }
  },
};
