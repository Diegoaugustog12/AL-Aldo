// Conta do custo de produção (sem tela). Por atividade do sítio, em um mês típico:
//   gastos dos últimos 90 dias ÷ meses + investimentos divididos pela vida útil + mão de obra
//   + parte dos gastos gerais, na proporção dos gastos diretos de cada atividade.
// O custo de cada unidade é isso ÷ o que se produz em um mês.
import { extras, porMes } from './receitaConta.js';
export const ATIVIDADES = { leite: 'Vacas / leite', ovo: 'Galinhas / ovos', porco: 'Porcos', horta: 'Horta', geral: 'Todo o sítio' };
const PISTAS = [['ovo', /galinh|milho|poedeira|pintinh|ovo/], ['porco', /porc|leit[aã]o|su[ií]n/], ['leite', /vaca|bezerr|leite|ordenha|sal mineral|silagem|curral|pasto/], ['horta', /horta|semente|adubo|muda/]];
export const adivinhar = (texto = '') => PISTAS.find(([, r]) => r.test(texto.toLowerCase()))?.[0] || 'geral';
const DIA = 86400000;

export function contaProducao(estado, agora = Date.now()) {
  const { dinheiro, producoes, produtos, config } = estado;
  const idade = (q) => Math.max(0, (agora - Date.parse(q)) / DIA);
  const gastos = dinheiro.filter((m) => m.despesa && m.area === 'sitio').map((m) => ({ ...m, atividade: m.atividade || adivinhar(m.texto), dias: idade(m.quando) }));
  const catDe = (pid) => produtos.get(pid)?.cat;
  const recentes = producoes.filter((x) => idade(x.quando) <= 90);
  const feitas = recentes.filter((x) => ['leite', 'ovo', 'horta'].includes(catDe(x.pid)));
  // Com poucos dias anotados, conta pelo menos um mês de gasto e projeta a produção para 30 dias.
  const dias = Math.min(90, Math.max(1, ...feitas.map((x) => idade(x.quando)), ...gastos.filter((g) => !g.meses && g.dias <= 90).map((g) => g.dias)));
  const meses = Math.max(1, dias / 30);
  const soma = (l, f) => l.reduce((s, x) => s + f(x), 0);
  const mensal = {};
  for (const k of Object.keys(ATIVIDADES)) {
    const dela = gastos.filter((g) => g.atividade === k);
    mensal[k] = {
      gastos: soma(dela.filter((g) => !g.meses && g.dias <= 90), (g) => g.valor) / meses,
      invest: soma(dela.filter((g) => g.meses && g.dias < g.meses * 30.4), (g) => g.valor / g.meses),
    };
  }
  // Fixos do mês (salário, contador…) entram como gasto de todo o sítio, sem precisar lançar.
  const mao = (config.custoMaoDeObra || 0) + Object.entries(config).filter(([k, v]) => k.startsWith('fixo:') && v).reduce((s, [, v]) => s + porMes(v), 0);
  const geral = mensal.geral.gastos + mensal.geral.invest + mao;
  const producaoMes = (k) => (soma(feitas.filter((x) => catDe(x.pid) === k), (x) => x.qtd) / 1000 / dias) * 30; // unidades
  const ativas = ['leite', 'ovo', 'porco', 'horta'].map((k) => ({ k, direto: mensal[k].gastos + mensal[k].invest, producao: k === 'porco' ? 0 : producaoMes(k), ...mensal[k] }))
    .filter((a) => a.direto > 0 || a.producao > 0);
  const diretos = soma(ativas, (a) => a.direto);
  for (const a of ativas) {
    a.parteGeral = geral * (diretos ? a.direto / diretos : 1 / ativas.length);
    a.total = a.direto + a.parteGeral;
    // Horta mistura pé e quilo: fica só o total do mês.
    a.porUnidade = a.total > 0 && a.producao > 0 && a.k !== 'horta' ? a.total / a.producao : null;
  }

  // Custo de cada produto do sítio, em centavos por unidade.
  const custos = new Map();
  const leite = ativas.find((a) => a.k === 'leite')?.porUnidade ?? null;
  for (const p of produtos.values()) {
    const a = p.origem === 'sitio' && ativas.find((x) => x.k === p.cat);
    if (a?.porUnidade != null) custos.set(p.pid, a.porUnidade);
  }
  // Queijo e derivados: leite usado (do sítio pelo custo, de parceiro pelo preço pago) + coalho, sal, embalagem.
  const feito = new Map();
  const lotes = new Map();
  for (const x of recentes) if (['queijo', 'derivado'].includes(catDe(x.pid))) lotes.set(x.junto || x.id, [...(lotes.get(x.junto || x.id) || []), x]);
  for (const lote of lotes.values()) {
    const litros = soma(lote, (x) => x.usoQtd || x.leiteParceiro || 0) / 1000;
    const precoLitro = lote.find((x) => x.precoLitro)?.precoLitro ?? (lote.some((x) => x.parceiro) ? null : leite);
    if (!litros || precoLitro == null) continue;
    // Queijo grande leva mais leite que o pequeno: divide pelo "litros em cada um", se informado.
    const peso = (x) => (x.qtd / 1000) * (config[`receita:${x.pid}`]?.litros || 1);
    const total = soma(lote, peso);
    for (const x of lote) {
      const f = feito.get(x.pid) || { qtd: 0, litros: 0, leite: 0 };
      const l = (litros * peso(x)) / total;
      f.qtd += x.qtd / 1000; f.litros += l; f.leite += l * precoLitro;
      feito.set(x.pid, f);
    }
  }
  const queijos = [...feito].map(([pid, f]) => {
    const insumos = extras(estado, pid).total, porUnidade = f.leite / f.qtd + insumos;
    custos.set(pid, porUnidade);
    return { pid, litros: f.litros / f.qtd, leite: f.leite / f.qtd, insumos, porUnidade };
  });
  return { ativas, queijos, custos, mao, geral, dias: Math.round(dias) };
}
