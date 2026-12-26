// Entende uma tarefa falada: "arrumar a cerca amanhã urgente, preciso de prego e martelo".
import { diaLocal, somarDias } from './nucleo.js';

const palavra = (p) => new RegExp(`(?<![\\p{L}\\d])(?:${p})(?![\\p{L}\\d])`, 'iu');
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function entender(fala, hoje = diaLocal()) {
  let texto = ` ${fala.trim()} `, data = hoje, prioridade = 'media', itens = [];
  const tira = (p) => { const m = texto.match(palavra(p)); if (m) texto = texto.replace(m[0], ' '); return m; };

  tira('(?:não é|nada) urgente|sem urgência') && (prioridade = 'baixa');
  let lista = texto.match(/(?<!\p{L})(?:(?:(?:eu )?(?:vou |vai )?(?:precis[ao]r?|precisando) de)|ferramentas:|materiais:)(?!\p{L}):?(.*)$/iu);
  // "preciso de comprar ração" é a própria tarefa, não uma lista de materiais.
  if (lista && !texto.slice(0, lista.index).trim()) lista = null;
  if (lista) {
    texto = texto.slice(0, lista.index);
    let resto = ` ${lista[1]} `;
    // Data e urgência ditas depois da lista continuam valendo.
    for (const p of ['depois de amanhã', 'amanhã', 'hoje', 'urgente', 'importante', 'quando der']) {
      const m = resto.match(palavra(p));
      if (m) { resto = resto.replace(m[0], ' '); texto += ` ${m[0]}`; }
    }
    itens = resto.split(/[,.;]| e (?!mei[oa])(?=\p{L})/u).map((s) => s.trim().replace(/^(?:de |um |uma |uns |umas |o |a |os |as )/iu, '').trim().slice(0, 40))
      .filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1));
  }

  if (prioridade !== 'baixa' && tira('(?:é |está )?(?:muito )?urgente')) prioridade = 'alta';
  else if (tira('(?:é )?importante')) prioridade = 'media';
  else if (tira('quando der|sem pressa')) prioridade = 'baixa';

  let m;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const comMes = tira(`(?:para |pra )?(?:no dia |dia )(\\d{1,2}) de (?:${MESES.join('|')})`);
  if (comMes) {
    const d = comMes[0].match(/\d+/)[0].padStart(2, '0'), mes = String(MESES.findIndex((n) => comMes[0].toLowerCase().endsWith(n)) + 1).padStart(2, '0');
    const ano = Number(hoje.slice(0, 4));
    data = `${`${ano}-${mes}-${d}` < hoje ? ano + 1 : ano}-${mes}-${d}`;
  } else
  if (tira('(?:para |pra )?depois de amanhã')) data = somarDias(hoje, 2);
  else if (tira('(?:para |pra )?amanhã')) data = somarDias(hoje, 1);
  else if (tira('(?:para |pra )?hoje')) data = hoje;
  else if ((m = tira('daqui (?:a )?(\\d{1,3}) dias?'))) data = somarDias(hoje, Number(m[0].match(/\d+/)[0]));
  else if (tira('(?:na )?semana que vem')) data = somarDias(hoje, 7);
  else if ((m = tira(`(?:para |pra )?(?:no dia |dia )(\\d{1,2})`))) {
    const alvo = Number(m[0].match(/\d+/)[0]);
    for (let n = 0; n < 62; n++) if (Number(somarDias(hoje, n).slice(8)) === alvo) { data = somarDias(hoje, n); break; }
  } else {
    const [a, mes, d] = hoje.split('-').map(Number), agora = new Date(a, mes - 1, d).getDay();
    for (let i = 0; i < 7; i++) {
      // "segunda" sozinho pode ser "segunda vez": exige "feira", "na" ou "no" antes.
      const nome = SEMANA[i], p = i === 0 || i === 6 ? `(?:(?:no|para o|pra|para) )?${nome}` : `(?:(?:na|para|pra) ${nome}(?:[- ]feira)?|${nome}[- ]feira)`;
      if (tira(p)) { data = somarDias(hoje, (i - agora + 7) % 7 || 7); break; }
    }
  }

  texto = texto.replace(/\s+/g, ' ').replace(/^[\s,.;]+|[\s,.;]+$/g, '').replace(/[\s,]+(?:e|que|vou|vai)$/iu, '').replace(/\s*([,.;])(?:\s*[,.;])+/g, '$1');
  return { texto: (texto ? texto[0].toUpperCase() + texto.slice(1) : '').slice(0, 60), data, prioridade, itens };
}
