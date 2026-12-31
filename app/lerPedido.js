// Tira de uma mensagem do WhatsApp quanto a pessoa quer de cada produto. Na dúvida, não chuta.
const limpa = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const palavra = (s) => s.replace(/(oes|aes)$/, 'ao').replace(/s$/, '');
const palavras = (s) => limpa(s).match(/\d+(?:[.,]\d+)?|[a-z]+/g)?.map(palavra) || [];
const NUMEROS = { um: 1, uma: 1, doi: 2, dua: 2, tre: 3, quatro: 4, cinco: 5, sei: 6, sete: 7, oito: 8, nove: 9, dez: 10, meio: 0.5, meia: 0.5 };
const MEDIDAS = new Set(['litro', 'l', 'kg', 'quilo', 'kilo', 'k', 'g', 'grama', 'duzia', 'dz', 'unidade', 'un', 'peca', 'pote', 'potinho', 'de', 'do', 'da']);

export function lerPedido(texto, produtos) {
  const t = palavras(texto), itens = new Map(), usadas = new Set();
  // Nome mais comprido primeiro: "queijo frescal" não pode virar só "queijo".
  const nomes = produtos.map((p) => ({ p, n: palavras(p.nome).filter((w) => w !== 'de') })).filter((x) => x.n.length).sort((a, b) => b.n.length - a.n.length);
  for (let i = 0; i < t.length; i++) {
    let q = /^\d/.test(t[i]) ? Number(t[i].replace(',', '.')) : NUMEROS[t[i]];
    if (q === undefined) continue;
    let j = i + 1, medida = '';
    if (t[j] === 'e' && NUMEROS[t[j + 1]] === 0.5) { q += 0.5; j += 2; }
    while (MEDIDAS.has(t[j]) || t[j] === 'duzia') { if (t[j] !== 'de') medida ||= t[j]; j++; }
    const resto = t.slice(j).filter((w) => w !== 'de');
    let achados = nomes.filter((x) => x.n.every((w, k) => resto[k] === w));
    // "2 queijos" com um queijo só cadastrado, ou "uma dúzia de ovos" para "Ovos caipiras".
    if (!achados.length) achados = nomes.filter((x) => x.n[0] === resto[0]);
    if (achados.length > 1 && achados[0].n.length === achados[1].n.length) continue;
    const p = achados[0]?.p;
    if (!p || usadas.has(p.pid)) continue;
    if (medida === 'g' || medida === 'grama') q /= 1000;
    if (p.un === 'dz' && medida !== 'duzia' && medida !== 'dz') q /= 12;
    usadas.add(p.pid); itens.set(p.pid, Math.round(q * 1000));
  }
  return itens;
}

// "o doce eu pago daqui a 15 dias": qual produto fica para depois, e em quantos dias.
const PRAZOS = [[/(?:daqui|dentro)(?: a| de)? (\d+) dias?|\bem (\d+) dias?|com (\d+) dias?/, (m) => Number(m[1] || m[2] || m[3])], [/(?:daqui(?: a)? )?(?:uma )?semana que vem|daqui(?: a)? uma semana/, () => 7], [/quinze dias/, () => 15], [/mes que vem|daqui(?: a)? um mes/, () => 30]];
const doNome = (p) => palavras(p.nome).filter((w) => w !== 'de');
/** Produtos citados no texto, com ou sem quantidade. O nome mais comprido vale primeiro. */
export function citados(texto, produtos) {
  let resto = ` ${palavras(texto).filter((w) => w !== 'de').join(' ')} `;
  const achados = [], nomes = produtos.map((p) => ({ p, n: doNome(p).join(' ') })).filter((x) => x.n).sort((a, b) => b.n.length - a.n.length);
  for (const { p, n } of nomes) if (resto.includes(` ${n} `)) { achados.push(p); resto = resto.replace(` ${n} `, ' . '); }
  // "o doce" para "Doce de leite": só quando um único produto começa assim.
  for (const w of resto.trim().split(' ')) { const x = nomes.filter((i) => i.n.split(' ')[0] === w && !achados.includes(i.p)); if (x.length === 1) achados.push(x[0].p); }
  return achados;
}
export function lerPrazo(texto, produtos) {
  const pids = new Set(); let dias = 0;
  for (const trecho of limpa(texto).split(/[.;!?\n,]| e (?=[oa] )|\bmas\b/)) {
    for (const [re, quantos] of PRAZOS) {
      const m = trecho.match(re); if (!m || !/pag|fiado|acert|depois/.test(limpa(texto))) continue;
      dias = quantos(m); for (const p of citados(trecho, produtos)) pids.add(p.pid);
      break;
    }
  }
  return { dias, pids };
}
export function assunto(texto, temItens) {
  const t = limpa(texto);
  if (/devendo|\bdevo\b|minha conta|quanto (eu )?(to|estou|tou) /.test(t)) return 'divida';
  if (/quer|manda|trazer|traz\b|entrega|encomend|separa|me ve\b|gostaria|preciso/.test(t) && temItens) return 'pedido';
  if (/quanto (e|esta|ta|custa|sai|fica)\b|preco|valor/.test(t)) return 'preco';
  return temItens ? 'pedido' : 'outro';
}
