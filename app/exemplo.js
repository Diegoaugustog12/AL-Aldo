// Dados inventados, só para a prévia.
globalThis.EXEMPLO = () => {
  let n = 0;
  const l = (diasAtras, tipo, dados, autor = 'Lívia') => {
    const q = new Date(Date.now() - diasAtras * 86400000 - 3600000 + ++n * 60000);
    return { id: `exemplo-${String(n).padStart(3, '0')}`, tipo, dados, autor, criado_em: q.toISOString() };
  };
  const prod = (pid, nome, emoji, un, preco, custo, origem, minimo = 0) => l(9, 'produto', { pid, nome, emoji, un, preco, custo, origem, minimo, ativo: true });
  const venda = (d, itens, forma, extra, autor) => l(d, 'venda', { itens: itens.map(([pid, qtd, preco]) => ({ pid, qtd: qtd * 1000, preco })), total: itens.reduce((s, [, q, p]) => s + Math.round(q * p), 0), forma, ...extra }, autor);
  const hoje = new Date();
  const em = (n) => { const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const sitio = [
    l(9, 'animal', { aid: 'm', nome: 'Mimosa', especie: 'bovino', sexo: 'f', lote: false }, 'Aldo'), l(9, 'animal', { aid: 'e', nome: 'Estrela', especie: 'bovino', sexo: 'f', lote: false }, 'Aldo'),
    l(9, 'animal', { aid: 'g', nome: 'Galinhas do terreiro', especie: 'galinha', lote: true, qtd: 42 }, 'Aldo'), l(9, 'animal', { aid: 'p', nome: 'Leitões', especie: 'porco', lote: true, qtd: 8 }, 'Aldo'),
    l(9, 'animal', { aid: 't', nome: 'Trovão', especie: 'cavalo', sexo: 'm', lote: false }, 'Aldo'),
    l(5, 'tratamento', { tid: 't1', remedio: 'Vermífugo (exemplo)', aids: ['p'], data: em(-13), carencia: '' }, 'Aldo'),
    l(5, 'lembrete', { rid: 'r1', de: 't1', texto: 'Repetir Vermífugo (exemplo)', data: em(2), aids: ['p'], remedio: 'Vermífugo (exemplo)' }, 'Aldo'),
    l(1, 'tratamento', { tid: 't2', remedio: 'Remédio (exemplo)', aids: ['m'], data: em(-1), carencia: em(3) }, 'Aldo'),
    l(8, 'loja', { fid: 'f1', nome: 'Agropecuária Exemplo', tel: '24 90000-0001' }), l(8, 'loja', { fid: 'f2', nome: 'Casa do Campo (exemplo)', tel: '24 90000-0002' }),
    l(8, 'item', { iid: 'i1', nome: 'Ração de galinha', un: 'kg', tem: 20000, porDia: 4000, contado: em(0) }), l(8, 'item', { iid: 'i2', nome: 'Coalho', un: 'L' }), l(8, 'item', { iid: 'i3', nome: 'Sal mineral', un: 'kg' }),
    l(3, 'preco', { iid: 'i1', fid: 'f1', tam: 25000, preco: 6800 }), l(3, 'preco', { iid: 'i1', fid: 'f2', tam: 20000, preco: 5900 }),
    l(3, 'preco', { iid: 'i2', fid: 'f1', tam: 1000, preco: 4200 }), l(3, 'preco', { iid: 'i2', fid: 'f2', tam: 1000, preco: 3850 }), l(3, 'preco', { iid: 'i3', fid: 'f1', tam: 25000, preco: 9500 }),
  ];
  const conta = (chave, dados) => l(1, 'custos', { chave, ...dados });
  const agenda = [
    l(1, 'tarefa', { tid: 'x1', texto: 'Consertar a cerca do pasto', data: em(0), prioridade: 'alta', itens: ['Arame', 'Alicate'], todos: true }, 'Aldo'),
    l(1, 'tarefa', { tid: 'x2', texto: 'Lavar as formas de queijo', data: em(1), prioridade: 'media', itens: [], todos: true }),
    l(2, 'cliente', { cid: 'c-ex', nome: 'Seu Antônio (exemplo)', tel: '24 90000-0003' }),
    l(1, 'encomenda', { eid: 'en1', cid: 'c-ex', itens: [{ pid: 'q', qtd: 2000, preco: 3500 }], obs: '', total: 7000, sinal: 2000, data: em(2), forma: 'pix' }),
  ];
  return [...sitio, ...agenda,
    conta('o|produzir', { preco: 1500, qtd: 40000, racao: 28000, remedio: 3000, horas: 20000 }),
    conta('o|comprar', { preco: 1500, qtd: 40000, compra: 1100, horas: 4000 }),
    conta('q|proprio', { preco: 3500, qtd: 40000, porUn: 5000, custoLitro: 280, insumos: 200, horas: 30000 }),
    conta('q|comprar', { preco: 3500, qtd: 40000, compra: 2600, horas: 5000 }),
    prod('q', 'Queijo minas', '🧀', 'un', 3500, 1800, 'sitio', 3000), prod('o', 'Caipira', '🥚', 'dz', 1500, 700, 'sitio', 4000),
    prod('l', 'Fresco', '🥛', 'L', 600, 280, 'sitio'), prod('c', 'Queijo canastra', '🧀', 'kg', 7800, undefined, 'fora'), prod('m', 'Mel', '🍯', 'un', 3200, undefined, 'fora'),
    l(8, 'entrada', { pid: 'q', qtd: 14000, origem: 'sitio' }), l(8, 'entrada', { pid: 'o', qtd: 20000, origem: 'sitio' }, 'Aldo'), l(8, 'entrada', { pid: 'l', qtd: 40000, origem: 'sitio' }, 'Aldo'),
    l(8, 'entrada', { pid: 'c', qtd: 6000, origem: 'compra', valor: 31200, forma: 'depois', fornecedor: 'Fornecedor de exemplo' }), l(8, 'entrada', { pid: 'm', qtd: 8000, origem: 'compra', valor: 15200, forma: 'pix', fornecedor: '' }),
    l(8, 'cliente', { cid: 'j', nome: 'João' }), l(8, 'cliente', { cid: 'r', nome: 'Dona Rosa' }), l(8, 'cliente', { cid: 'p', nome: 'Paulo' }),
    venda(5, [['q', 2, 3500], ['o', 1, 1500]], 'pix'), venda(4, [['l', 6, 600]], 'dinheiro', {}, 'Aldo'), venda(3, [['q', 3, 3500], ['m', 1, 3200]], 'fiado', { cid: 'j' }),
    venda(2, [['o', 3, 1500]], 'fiado', { cid: 'r' }, 'Aldo'), l(1, 'recebimento', { cid: 'j', valor: 5000, forma: 'pix' }), l(1, 'despesa', { descricao: 'Embalagem', valor: 2500, area: 'loja', forma: 'dinheiro' }),
    venda(0, [['q', 2, 3500], ['c', 0.5, 7800]], 'cartao', { maquina: 'infinitepay' }), venda(0, [['o', 2, 1500], ['l', 4, 600]], 'dinheiro', {}, 'Aldo'), venda(0, [['q', 1, 3500]], 'pix'),
  ];
};
