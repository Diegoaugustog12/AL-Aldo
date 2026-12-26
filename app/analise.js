// Análise: margem de cada produto e melhores clientes.
import { resumo, quantia, reais } from './nucleo.js';
import { app, esc, fichas, campo, torrada, folha, fechar } from './comum.js';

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
export function meta() {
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
  periodoClientes: (v) => { periodoClientes = v; },
};
