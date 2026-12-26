// Dados inventados, só para a prévia.
globalThis.EXEMPLO = () => {
  let n = 0;
  const l = (diasAtras, tipo, dados, autor = 'Lívia') => {
    const q = new Date(Date.now() - diasAtras * 86400000 - 3600000 + ++n * 60000);
    return { id: `exemplo-${String(n).padStart(3, '0')}`, tipo, dados, autor, criado_em: q.toISOString() };
  };
  const prod = (pid, nome, emoji, un, preco, custo, origem, minimo = 0) => l(9, 'produto', { pid, nome, emoji, un, preco, custo, origem, minimo, ativo: true });
  const venda = (d, itens, forma, extra, autor) => l(d, 'venda', { itens: itens.map(([pid, qtd, preco]) => ({ pid, qtd: qtd * 1000, preco })), total: itens.reduce((s, [, q, p]) => s + Math.round(q * p), 0), forma, ...extra }, autor);
  return [
    prod('q', 'Queijo minas', '🧀', 'un', 3500, 1800, 'sitio', 3000), prod('o', 'Ovos caipira', '🥚', 'dz', 1500, 700, 'sitio', 4000),
    prod('l', 'Leite', '🥛', 'L', 600, 280, 'sitio'), prod('c', 'Queijo canastra', '🧀', 'kg', 7800, undefined, 'fora'), prod('m', 'Mel', '🍯', 'un', 3200, undefined, 'fora'),
    l(8, 'entrada', { pid: 'q', qtd: 14000, origem: 'sitio' }), l(8, 'entrada', { pid: 'o', qtd: 20000, origem: 'sitio' }, 'Aldo'), l(8, 'entrada', { pid: 'l', qtd: 40000, origem: 'sitio' }, 'Aldo'),
    l(8, 'entrada', { pid: 'c', qtd: 6000, origem: 'compra', valor: 31200, forma: 'depois', fornecedor: 'Fornecedor de exemplo' }), l(8, 'entrada', { pid: 'm', qtd: 8000, origem: 'compra', valor: 15200, forma: 'pix', fornecedor: '' }),
    l(8, 'cliente', { cid: 'j', nome: 'João' }), l(8, 'cliente', { cid: 'r', nome: 'Dona Rosa' }), l(8, 'cliente', { cid: 'p', nome: 'Paulo' }),
    venda(5, [['q', 2, 3500], ['o', 1, 1500]], 'pix'), venda(4, [['l', 6, 600]], 'dinheiro', {}, 'Aldo'), venda(3, [['q', 3, 3500], ['m', 1, 3200]], 'fiado', { cid: 'j' }),
    venda(2, [['o', 3, 1500]], 'fiado', { cid: 'r' }, 'Aldo'), l(1, 'recebimento', { cid: 'j', valor: 5000, forma: 'pix' }), l(1, 'despesa', { descricao: 'Embalagem', valor: 2500, area: 'loja', forma: 'dinheiro' }),
    venda(0, [['q', 2, 3500], ['c', 0.5, 7800]], 'cartao', { maquina: 'infinitepay' }), venda(0, [['o', 2, 1500], ['l', 4, 600]], 'dinheiro', {}, 'Aldo'), venda(0, [['q', 1, 3500]], 'pix'),
  ];
};
