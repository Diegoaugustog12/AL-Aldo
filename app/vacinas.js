// Saúde dos animais: quais vacinas cada um precisa (guia geral) e a família (mãe, pai, filhos).
// Fontes: PNCEBT/Mapa (brucelose), Embrapa e Senar. Resumos em biblioteca.js. O veterinário é quem confirma.
import { app, $, esc, simples, dataBr, campo, torrada } from './comum.js';
import { diaLocal, somarDias } from './nucleo.js';
import * as banco from './banco.js';
import { campoRemedio, resumoDe } from './biblioteca.js';
import { folhaDose } from './dose.js';

// de/ate em dias de vida; reforco = dias depois da 1ª dose; cada = repetir a cada tantos dias.
const v = (k, nome, de, extra = {}) => ({ k, nome, de, ...extra });
const umbigo = v('umbigo', 'Cura do umbigo (iodo)', 0, { ate: 7 });
const verme = (de, cada) => v('verme', 'Vermífugo', de, { cada, nota: 'O veterinário diz o produto e o intervalo.' });
const GUIA = {
  bovino: [
    umbigo, verme(90, 180),
    v('brucelose', 'Brucelose', 90, { ate: 240, sexo: 'f', nota: 'Obrigatória. Só fêmea, uma vez, dos 3 aos 8 meses, com veterinário.' }),
    v('clostridiose', 'Clostridiose (manqueira, botulismo, tétano)', 120, { reforco: 30, cada: 365 }),
    v('raiva', 'Raiva', 90, { reforco: 30, cada: 365, nota: 'Obrigatória onde há foco. Pergunte na defesa agropecuária.' }),
    v('lepto', 'Leptospirose', 120, { reforco: 30, cada: 180, nota: 'Se o veterinário indicar.' }),
    v('ibr', 'IBR e BVD (aborto)', 365, { sexo: 'f', reforco: 30, cada: 365, nota: 'Antes de cobrir, se o veterinário indicar.' })],
  cabra: [
    umbigo,
    v('clostridiose', 'Clostridiose', 60, { reforco: 30, cada: 365 }),
    v('raiva', 'Raiva', 90, { cada: 365, nota: 'Onde há foco.' })],
  porco: [
    umbigo, v('ferro', 'Ferro para leitão', 3, { ate: 15 }), verme(60, 180),
    v('coli', 'Colibacilose (porca prenhe)', 180, { sexo: 'f', nota: 'No fim de cada prenhez.' }),
    v('mico', 'Micoplasma (pneumonia)', 21, { reforco: 21, ate: 150 }),
    v('circo', 'Circovírus', 21, { ate: 150 }),
    v('pple', 'Parvovirose, leptospirose e erisipela', 180, { reforco: 21, cada: 180, nota: 'Só para porca de cria e cachaço.' })],
  cavalo: [
    umbigo, verme(60, 120),
    v('herpes', 'Herpes (aborto da égua)', 1095, { sexo: 'f', nota: 'Só se estiver prenhe: 5º, 7º e 9º mês.' }),
    v('tetano', 'Tétano', 120, { reforco: 30, cada: 365 }),
    v('encefalo', 'Encefalomielite', 120, { reforco: 30, cada: 365 }),
    v('raiva', 'Raiva', 90, { reforco: 30, cada: 365, nota: 'Onde há foco.' }),
    v('influenza', 'Influenza (gripe)', 180, { reforco: 30, cada: 180 })],
  galinha: [
    v('marek', 'Marek', 0, { ate: 2, nota: 'No 1º dia. O pintinho comprado costuma vir vacinado.' }),
    v('newcastle', 'Newcastle', 7, { reforco: 21, cada: 90 }),
    v('bouba', 'Bouba', 10, { ate: 120 }),
    v('gumboro', 'Gumboro', 14, { reforco: 14, ate: 60 }),
    v('coriza', 'Coriza', 35, { ate: 180, nota: 'Onde há o problema.' }), verme(60, 120)],
};
const AVISO = { bovino: 'Febre aftosa: não vacinar (está proibida).' };

export const tipoDe = (especie) => {
  const n = simples(`${especie} ${app.E.categorias.get(`bicho:${especie}`)?.nome || ''}`);
  return /bovin|bufal/.test(n) ? 'bovino' : /cabra|bode|caprin|ovelha|carneiro|ovin/.test(n) ? 'cabra' : /porco|suin/.test(n) ? 'porco'
    : /cavalo|egua|jumento|burro|mula/.test(n) ? 'cavalo' : /galinha|frango|galo/.test(n) ? 'galinha' : '';
};

/** "2024" ou "10/03/2024". Devolve {data, soAno}; null se não der para entender. */
export function lerQuando(texto) {
  const t = String(texto || '').trim(), hoje = diaLocal();
  if (/^(19|20)\d\d$/.test(t)) return `${t}-01-01` > hoje ? null : { data: `${t}-07-01` > hoje ? hoje : `${t}-07-01`, soAno: true };
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (!m) return null;
  const a = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), data = diaLocal(new Date(a, m[2] - 1, Number(m[1])));
  return Number(data.slice(8)) === Number(m[1]) && data <= hoje && a > 1900 ? { data, soAno: false } : null;
}
export const escreverData = (data, soAno) => (!data ? '' : soAno ? data.slice(0, 4) : data.split('-').reverse().join('/'));
export const quandoDei = (t) => (t.semData ? 'sem data' : t.soAno ? t.data.slice(0, 4) : dataBr(t.data));

const dias = (a) => (a.nasc ? Math.round((Date.parse(diaLocal()) - Date.parse(a.nasc)) / 86400000) : null);
export function idade(a) {
  const d = dias(a); if (d == null) return '';
  const meses = Math.floor(d / 30.4), anos = Math.floor(d / 365.25);
  if (a.nascAno) return `nasceu em ${a.nasc.slice(0, 4)}`;
  return d < 60 ? `${d} dias` : meses < 24 ? `${meses} meses` : `${anos} anos`;
}
export const filhote = (a) => !a.lote && dias(a) != null && dias(a) < 365 && ['bovino', 'cavalo'].includes(tipoDe(a.especie));
/** Bezerra, novilha, garrote… pela idade e pelo sexo. */
export function fasesDaVida(a) {
  const d = dias(a), t = tipoDe(a.especie), f = a.sexo === 'f';
  if (d == null || a.lote) return '';
  if (t === 'bovino') return d < 365 ? (f ? 'Bezerra' : 'Bezerro') : d < 730 ? (f ? 'Novilha' : 'Garrote') : '';
  if (t === 'cavalo') return d < 365 ? (f ? 'Potra' : 'Potro') : '';
  if (t === 'porco') return d < 70 ? 'Leitão' : '';
  if (t === 'cabra') return d < 180 ? 'Filhote' : '';
  return '';
}

const rotuloIdade = (d) => (d === 0 ? 'ao nascer' : d < 60 ? `aos ${d} dias` : `aos ${Math.round(d / 30.4)} meses`);
function situacao(a, x, doses) {
  const d = dias(a), ultima = doses[doses.length - 1];
  if (!ultima) {
    if (d == null) return { s: 'saber', texto: `Começa ${rotuloIdade(x.de)}` };
    if (x.ate != null && d > x.ate) return { s: 'passou', texto: 'Passou da idade. Fale com o veterinário.' };
    return d < x.de ? { s: 'depois', texto: `Dar a partir de ${dataBr(somarDias(a.nasc, x.de))}` } : { s: 'agora', texto: 'Dar agora' };
  }
  const dei = `Dada: ${quandoDei(ultima)}`;
  const reforco = x.reforco && doses.length === 1, passo = reforco ? x.reforco : x.cada;
  if (!passo || ultima.semData || ultima.soAno) return { s: 'feito', texto: dei };
  const prox = somarDias(ultima.data, passo), nome = reforco ? 'Reforço' : 'Repetir';
  return prox <= diaLocal() ? { s: 'agora', texto: `${nome} agora · ${dei}` } : { s: 'feito', texto: `${dei} · ${nome.toLowerCase()} em ${dataBr(prox)}` };
}
// Fora da idade some da lista. Brucelose é obrigatória: a novilha sem anotação ainda é avisada até 2 anos.
const cabeNaIdade = (a, x) => x.ate == null || dias(a) == null || dias(a) <= (x.k === 'brucelose' ? 730 : x.ate);
function guiaDe(a) {
  return (GUIA[tipoDe(a.especie)] || []).filter((x) => !x.sexo || a.lote || !a.sexo || a.sexo === x.sexo);
}
const tomou = (x, t) => t.vac === x.k || simples(t.remedio) === simples(x.nome);
export function vacinasDe(a) {
  const dadas = app.E.tratamentos.filter((t) => t.aids.includes(a.aid) && !app.E.anulados.has(t.id)).sort((p, q) => p.data.localeCompare(q.data));
  return guiaDe(a).filter((x) => cabeNaIdade(a, x) || dadas.some((t) => tomou(x, t))).map((x) => ({ ...x, ...situacao(a, x, dadas.filter((t) => tomou(x, t))) }));
}
export const paraDar = (a) => (a.saiu || a.ativo === false ? [] : vacinasDe(a).filter((x) => x.s === 'agora'));

export function secaoVacinas(a) {
  const ordem = { agora: 0, passou: 1, depois: 2, saber: 2, feito: 3 };
  const l = vacinasDe(a).sort((p, q) => ordem[p.s] - ordem[q.s]), tipo = tipoDe(a.especie);
  return `<h2>Saúde e vacinas</h2>
    ${a.saiu ? '' : `<button class="botao" data-a="outraVacina" data-id="${a.aid}">+ Adicionar vacina ou remédio</button>`}
    ${l.length ? `<div class="lista">${l.map((x) => `<div class="vacina-linha ${x.s}"><div><b>${esc(x.nome)}</b><small class="estado">${esc(x.texto)}</small>${x.nota ? `<small>${esc(x.nota)}</small>` : ''}${resumoDe(x.nome)}</div>
      ${a.saiu ? '' : `<button data-a="deiVacina" data-id="${a.aid}" data-k="${x.k}">${x.s === 'feito' ? 'De novo' : 'Já dei'}</button>`}</div>`).join('')}</div>` : '<p class="apoio">Sem vacina de rotina para este bicho.</p>'}
    <p class="apoio">${AVISO[tipo] ? `${AVISO[tipo]} ` : ''}Guia geral: confirme com o veterinário.</p>`;
}

/** No cadastro novo: o que este bicho precisa, para marcar o que já tomou. */
export function previaVacinas(a, marcadas = new Map()) {
  const d = dias(a), todas = guiaDe(a), l = todas.filter((x) => cabeNaIdade(a, x));
  // Sem nascimento não dá para saber o que o bicho precisa: não mostra lista nenhuma.
  if (d == null && todas.length) return '<p class="apoio">Coloque o nascimento para ver as vacinas. Só o ano já serve.</p>';
  const quantos = d == null ? '' : d < 60 ? `${d} dias` : d < 730 ? `${Math.floor(d / 30.4)} meses` : `${Math.floor(d / 365.25)} anos`;
  const cabeca = d == null ? '' : `<p><b>Idade: ${a.nascAno ? 'cerca de ' : ''}${quantos}</b></p>${todas.length > l.length ? `<p class="apoio">Não precisa mais, pela idade: ${todas.filter((x) => !l.includes(x)).map((x) => esc(x.nome)).join(', ')}.</p>` : ''}`;
  if (!l.length) return `${cabeca}<p class="apoio">Sem vacina de rotina para este bicho.</p>`;
  return `${cabeca}<p class="apoio">Marque as que já tomou.</p>${l.map((x) => {
    const s = situacao(a, x, []);
    // Bicho crescido: as de repetição provavelmente já foram dadas alguma vez.
    if (s.s === 'agora' && x.cada && d > x.de + 365) s.texto = `Repete ${x.cada >= 365 ? 'todo ano' : `a cada ${Math.round(x.cada / 30.4)} meses`}`;
    return `<label class="opcao"><input type="checkbox" name="ja" value="${x.k}" ${marcadas.has(x.k) ? 'checked' : ''} data-abre="ja_${x.k}"><span>${esc(x.nome)}<small>${esc(s.texto)}</small></span></label>
      <div data-so="ja_${x.k}" ${marcadas.has(x.k) ? '' : 'hidden'}>${campo('Quando? (data ou só o ano)', `q_${x.k}`, `placeholder="10/03/2025 ou 2025" value="${esc(marcadas.get(x.k) || '')}"`)}</div>`;
  }).join('')}`;
}

export const outraNoCadastro = (especie) => `<div class="outra">${campoRemedio('outraVac', tipoDe(especie))}${campo('Quando? (data ou só o ano)', 'outraQuando', 'placeholder="10/03/2025 ou 2025"')}</div>`;

/** Lê as vacinas marcadas no cadastro. Devolve null (e avisa) se alguma data estiver errada. */
export function vacinasDoCadastro(f, a) {
  const feitas = [];
  const juntar = (nome, texto, extra = {}) => {
    const q = texto.trim() ? lerQuando(texto) : { data: diaLocal(), semData: true };
    if (!q) { torrada(`Confira a data de ${nome}.`); return false; }
    feitas.push({ tipo: 'tratamento', dados: { tid: banco.novoId(), remedio: nome, aids: [a.aid], carencia: '', ...q, ...extra } });
    return true;
  };
  for (const c of f.querySelectorAll('[name=ja]:checked')) {
    const x = guiaDe(a).find((y) => y.k === c.value);
    if (x && !juntar(x.nome, f.elements[`q_${x.k}`].value, { vac: x.k })) return null;
  }
  const nomes = f.querySelectorAll('[name=outraVac]'), datas = f.querySelectorAll('[name=outraQuando]');
  for (const [i, campoNome] of [...nomes].entries()) if (campoNome.value.trim() && !juntar(campoNome.value.trim(), datas[i].value)) return null;
  return feitas;
}

// Trocar o bicho, o sexo ou o nascimento refaz a lista sem perder o que foi marcado.
const refazerPrevia = (ev) => {
  const f = ev.target.form, alvo = f?.dataset.f === 'animal' && $('#previaVacinas', f);
  if (!alvo || !['especie', 'sexo', 'nasc', 'lote'].includes(ev.target.name)) return;
  const marcadas = new Map([...f.querySelectorAll('[name=ja]:checked')].map((c) => [c.value, f.elements[`q_${c.value}`].value]));
  const q = lerQuando(f.elements.nasc.value);
  alvo.innerHTML = previaVacinas({ especie: f.elements.especie.value, sexo: f.elements.sexo.value, nasc: q?.data, nascAno: q?.soAno, lote: f.elements.lote?.value === 'grupo' }, marcadas);
};
document.addEventListener('change', refazerPrevia);
// A idade aparece assim que a data fica completa, sem precisar sair do campo.
document.addEventListener('input', (ev) => { if (ev.target.name === 'nasc' && lerQuando(ev.target.value)) refazerPrevia(ev); });

export const ACOES = {
  deiVacina(b) {
    const a = app.E.animais.get(b.dataset.id);
    folhaDose(a, guiaDe(a).find((y) => y.k === b.dataset.k));
  },
  outraVacina(b) { folhaDose(app.E.animais.get(b.dataset.id)); },
  maisVacina(b) {
    const f = b.form;
    b.insertAdjacentHTML('beforebegin', outraNoCadastro(f.elements.especie.value));
    b.previousElementSibling.querySelector('input').focus();
  },
};

// ---------- Família ----------
const nomeBicho = (id) => app.E.animais.get(id)?.nome;
export const filhosDe = (aid) => [...app.E.animais.values()].filter((x) => x.ativo !== false && (x.mae === aid || x.pai === aid)).sort((a, b) => (a.nasc || '').localeCompare(b.nasc || ''));
function descendentes(aid, vistos = new Set()) {
  for (const x of filhosDe(aid)) if (!vistos.has(x.aid)) { vistos.add(x.aid); descendentes(x.aid, vistos); }
  return vistos;
}
export function campoPais(a) {
  const fora = a.aid ? descendentes(a.aid).add(a.aid) : new Set();
  const opcoes = (sexo, atual) => [...app.E.animais.values()].filter((x) => x.ativo !== false && !x.lote && x.sexo === sexo && !fora.has(x.aid) && (tipoDe(x.especie) === tipoDe(a.especie)))
    .sort((p, q) => p.nome.localeCompare(q.nome, 'pt-BR')).map((x) => `<option value="${x.aid}" ${x.aid === atual ? 'selected' : ''}>${esc(x.nome)}</option>`).join('');
  return `<label class="campo">Mãe<select name="mae"><option value="">Não sei</option>${opcoes('f', a.mae)}</select></label>
    <label class="campo">Pai<select name="pai"><option value="">Não sei</option>${opcoes('m', a.pai)}</select></label>
    ${campo('Pai de fora ou sêmen (nome)', 'paiNome', `maxlength="40" value="${esc(a.paiNome)}"`)}`;
}
/** Árvore de cima para baixo: avós, pais, o animal e os filhos. Vaga vazia abre o cadastro de quem recebe o parente. */
export function secaoFamilia(a) {
  const quem = (aid) => app.E.animais.get(aid);
  const vaga = (rotulo, filho, fora) => {
    if (fora) return `<div class="parente"><b>${esc(fora)}</b><small>${rotulo}</small></div>`;
    return filho ? `<button class="parente vago" data-a="ir" data-tela="novoAnimal" data-id="${filho.aid}">+ ${rotulo}</button>` : `<div class="parente vago"><small>${rotulo}</small>?</div>`;
  };
  const parente = (rotulo, aid, filho, fora) => (nomeBicho(aid) ? `<button class="parente" data-a="ir" data-tela="animal" data-id="${aid}"><b>${esc(nomeBicho(aid))}</b><small>${rotulo}</small></button>` : vaga(rotulo, filho, fora));
  const mae = quem(a.mae), pai = quem(a.pai), filhos = filhosDe(a.aid), vistos = new Set([a.aid]);
  let topo = a; // Sobe pela linha das mães até a primeira conhecida.
  while (quem(topo.mae) && !vistos.has(topo.mae)) { vistos.add(topo.mae); topo = quem(topo.mae); }
  // Linhagem: sobe sempre pela mãe (ou pelo pai) e desce por todos os filhos.
  const subir = (lado, nomes) => {
    const l = [], passou = new Set([a.aid]);
    for (let x = quem(a[lado]); x && !passou.has(x.aid); x = quem(x[lado])) { passou.add(x.aid); l.push([nomes[l.length] || `${l.length + 1}ª geração`, [x]]); }
    return l;
  };
  const descer = () => {
    const l = [], passou = new Set([a.aid]);
    for (let nivel = filhos; nivel.length; nivel = nivel.flatMap((x) => filhosDe(x.aid))) {
      nivel = nivel.filter((x) => !passou.has(x.aid) && passou.add(x.aid));
      if (nivel.length) l.push([['Filhos', 'Netos', 'Bisnetos', 'Tataranetos'][l.length] || `${l.length + 1}ª geração`, nivel]);
    }
    return l;
  };
  const linhagem = (titulo, l) => (l.length ? `<h2>${titulo}</h2><div class="lista">${l.flatMap(([grau, bichos]) => bichos.map((x) => `<button data-a="ir" data-tela="animal" data-id="${x.aid}"><span>${esc(x.nome)}<small>${grau}</small></span></button>`)).join('')}</div>` : '');
  return `<div class="arvore">
    <h3>Avós</h3><div>${parente('Mãe da mãe', mae?.mae, mae)}${parente('Mãe do pai', pai?.mae, pai)}${parente('Pai da mãe', mae?.pai, mae, mae?.paiNome)}${parente('Pai do pai', pai?.pai, pai, pai?.paiNome)}</div>
    <h3>Pais</h3><div>${parente('Mãe', a.mae, a)}${parente('Pai', a.pai, a, a.paiNome)}</div>
    <div class="este"><b>${esc(a.nome)}</b></div>
    <h3>Filhos (${filhos.length})</h3><div>${filhos.map((x) => parente(x.sexo === 'm' ? 'Filho' : x.sexo === 'f' ? 'Filha' : 'Filhote', x.aid)).join('') || '<p class="apoio">Nenhum anotado.</p>'}</div></div>
    ${vistos.size > 3 ? `<p class="apoio">Matriarca da família: <b>${esc(topo.nome)}</b></p>` : ''}
    ${linhagem('Linha das mães', subir('mae', ['Mãe', 'Avó', 'Bisavó', 'Tataravó']))}
    ${linhagem('Linha dos pais', subir('pai', ['Pai', 'Avô', 'Bisavô', 'Tataravô']))}
    ${linhagem('Descendentes', descer())}
    ${a.sexo ? `<button class="botao claro" data-a="novoFilho" data-id="${a.aid}">+ Cadastrar ${a.sexo === 'f' ? 'filho dela' : 'filho dele'}</button>` : ''}`;
}
ACOES.novoFilho = (b) => {
  const a = app.E.animais.get(b.dataset.id);
  app.cria = { especie: a.especie, [a.sexo === 'm' ? 'pai' : 'mae']: a.aid };
  app.ir('novoAnimal');
};
