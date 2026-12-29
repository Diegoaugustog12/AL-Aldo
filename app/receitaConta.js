// Quanto de insumo e de viagem vai em cada unidade de um produto (sem tela). Centavos.
// Gasto fixo: quantas vezes o valor cabe num mês médio.
export const PERIODOS_FIXO = { mes: ['Mês', 1], quinzena: ['Quinzena', 2], semana: ['Semana', 52 / 12], util: ['Dia, seg a sex', 5 * 52 / 12], sabado: ['Dia, seg a sáb', 6 * 52 / 12], dia: ['Todo dia', 365 / 12] };
export const porMes = (x) => x.valor * (PERIODOS_FIXO[x.cada]?.[1] || 1);

export const precoInsumo = (estado, iid) => {
  const i = estado.itens.get(iid);
  const p = [...estado.precos.values()].filter((x) => x.iid === iid && x.preco > 0 && x.tam > 0).sort((a, b) => b.quando.localeCompare(a.quando))[0];
  // Vale o mais novo: o "Paguei" do cadastro ou a compra anotada depois em Preços.
  if (i?.custoPreco > 0 && i.custoTam > 0 && !(p && p.quando > i.custoEm)) return i.custoPreco / i.custoTam;
  return p ? p.preco / p.tam : null;
};

export function custoViagem(config, v) {
  if (!v) return 0;
  if (v.valor) return v.valor;
  const c = config[`carro:${v.carro}`];
  return (c?.kml > 0 ? (v.km || 0) / (c.kml / 1000) / 1000 * c.combustivel : 0) + (v.dia || 0) + (v.pedagio || 0);
}

/** litros = leite em cada unidade, para o que se gasta "a cada X litros". */
export function extras(estado, pid) {
  const r = estado.config[`receita:${pid}`];
  if (!r) return { usa: [], outros: 0, viagem: 0, total: 0 };
  const usa = (r.usa || []).map((u) => {
    const preco = precoInsumo(estado, u.iid), vezes = u.base === 'leite' ? r.litros || 0 : 1;
    return { ...u, custo: preco == null || !u.cada ? null : (preco * u.qtd * vezes) / (u.cada / 1000) };
  });
  const viagem = r.viagem && r.rende > 0 ? custoViagem(estado.config, r.viagem) / (r.rende / 1000) : 0;
  const outros = r.insumos || 0;
  return { usa, outros, viagem, total: outros + viagem + usa.reduce((s, u) => s + (u.custo || 0), 0) };
}
