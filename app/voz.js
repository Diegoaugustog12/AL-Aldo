// Microfone em todo campo de digitar. Entra sozinho em cada tela nova.
import { icone } from './icones.js';
import { lerNumero } from './nucleo.js';

const PALAVRAS = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10 };

/** "vinte reais e 50 centavos", "2 e meio", "meia dúzia" viram o número escrito. */
export function emNumero(dito) {
  let t = ` ${dito.toLowerCase()} `.replace(/r\$/g, ' ').replace(/ meia d[uú]zia /, ' 6 ').replace(/ (uma )?d[uú]zia /, ' 12 ');
  t = t.replace(/(?<= )(zero|uma?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez)(?= )/g, (p) => PALAVRAS[p]);
  const reais = t.match(/(\d[\d.]*) rea(?:l|is) e (\d{1,2})(?: centavos)? /);
  if (reais) return `${reais[1]},${reais[2].padStart(2, '0')}`;
  const centavos = t.match(/ (\d{1,2}) centavos? /);
  if (centavos && !/rea(l|is)/.test(t)) return `0,${centavos[1].padStart(2, '0')}`;
  const meio = t.match(/(\d+) e mei[oa] /);
  if (meio) return `${meio[1]},5`;
  const n = t.match(/\d+(?:[.,]\d+)*/);
  if (n) return n[0];
  return / mei[oa] /.test(t) ? '0,5' : '';
}

const dinheiro = (n) => {
  const c = lerNumero(n);
  return c == null ? n : `R$ ${(c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
};
const H = '(\\d{1,2})', MIN = '(\\d{1,2}|meia)';
const relogio = (h, m, turno) => `${Number(h) < 12 && /tarde|noite/.test(turno || '') ? Number(h) + 12 : Number(h)}h${m ? (m === 'meia' ? '30' : m.padStart(2, '0')) : ''}`;

/** Dentro de uma frase: "12 reais" vira "R$ 12,00" e "12 horas e 30" vira "12h30". */
export function formatar(frase) {
  return frase
    .replace(/(?<![\p{L}])(uma?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez)(?= (?:rea(?:l|is)|horas?)(?![\p{L}]))/giu, (p) => PALAVRAS[p.toLowerCase()])
    .replace(/(?:R\$\s*)?(\d[\d.]*) rea(?:l|is) e (\d{1,2})(?: centavos)?/gi, (_, r, c) => dinheiro(`${r},${c.padStart(2, '0')}`))
    .replace(/(?:R\$\s*)?(\d[\d.]*(?:,\d+)?) rea(?:l|is)(?![\p{L}])/giu, (_, r) => dinheiro(r))
    .replace(/R\$\s*(\d[\d.]*(?:,\d+)?)/g, (_, r) => dinheiro(r.replace(/\.$/, '')) + (r.endsWith('.') ? '.' : ''))
    .replace(/(\d{1,2}) centavos?/gi, (_, c) => dinheiro(`0,${c.padStart(2, '0')}`))
    .replace(/meio[- ]dia e meia/gi, '12h30')
    .replace(new RegExp(`${H}(?::(\\d{2})| ?horas?(?: e ${MIN}(?: minutos)?)?)( da (?:manhã|tarde|noite))?`, 'gi'), (_, h, m1, m2, t) => relogio(h, m1 || m2, t))
    .replace(new RegExp(`((?:às|as) )${H}(?: e ${MIN}(?: minutos)?( da (?:manhã|tarde|noite))?| da (manhã|tarde|noite))(?![\\p{L}\\d])`, 'giu'), (_, a, h, m, t1, t2) => a + relogio(h, m, t1 || t2));
}

/** Para o campo de horário do celular, que só aceita "12:30". */
export function emRelogio(dito) {
  const t = formatar(`às ${dito.toLowerCase().replace(/^(às|as) /, '').replace(/meio[- ]dia/, '12 horas').replace(/meia[- ]noite/, '0 horas')}`);
  const m = t.match(/(\d{1,2})h(\d{2})?/) || t.match(/^às (\d{1,2})$/);
  return m && Number(m[1]) < 24 && Number(m[2] || 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : '';
}

export function arrumar(dito, tipo) {
  const t = dito.trim();
  if (tipo === 'numero') return emNumero(t);
  if (tipo === 'dinheiro') { const n = emNumero(t); return n && dinheiro(n); }
  if (tipo === 'relogio') return emRelogio(t);
  if (tipo === 'telefone') return t.replace(/\D/g, '');
  if (tipo === 'email') return t.toLowerCase().replace(/\s*arroba\s*/g, '@').replace(/\s+ponto\s+/g, '.').replace(/\s+/g, '');
  const limpo = formatar(t.replace(/\.$/, ''));
  return limpo ? limpo[0].toUpperCase() + limpo.slice(1) : '';
}

const tipoDe = (c) => c.type === 'time' ? 'relogio' : c.closest('label')?.textContent.includes('R$') ? 'dinheiro' : c.type === 'email' ? 'email' : c.type === 'tel' || c.inputMode === 'tel' ? 'telefone'
  : c.type === 'number' || ['decimal', 'numeric'].includes(c.inputMode) ? 'numero' : 'texto';

// Senha fica de fora: ninguém deve dizer senha em voz alta.
const CAMPOS = 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=tel], input[type=number], input[type=time], textarea';

/** Diz por que o microfone falhou. O código no fim ajuda a achar o defeito pelo print. */
export function motivo(erro) {
  const texto = { 'not-allowed': 'Microfone bloqueado. Libere nas permissões do app ou do Chrome.', 'service-not-allowed': 'O celular bloqueou a voz. Use o microfone do teclado.',
    'audio-capture': 'Outro app pode estar usando o microfone.', network: 'Para falar precisa de internet.', 'no-speech': 'Não ouvi nada. Toque e fale logo.',
    'language-not-supported': 'Este celular não tem voz em português.' }[erro] || 'A voz não funcionou. Use o microfone do teclado.';
  return `${texto} (${erro})`;
}

let ouvindo = null;

/** Um toque ouve, outro para. Vale para todos os microfones do app. */
export function ouvir(botao, aoDizer, avisar) {
  const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (ouvindo) return ouvindo.parar();
  const rec = new Ouvido(), desenho = botao.innerHTML, nome = botao.getAttribute('aria-label');
  let respondeu = false, parou = false, limite;
  const fim = () => {
    clearTimeout(limite); ouvindo = null; botao.innerHTML = desenho;
    botao.setAttribute('aria-label', nome); botao.setAttribute('aria-pressed', 'false');
  };
  const parar = () => { parou = true; rec.stop(); };
  rec.lang = 'pt-BR';
  rec.onresult = (e) => { respondeu = true; aoDizer(e.results[0][0].transcript); };
  rec.onerror = (e) => { respondeu = true; if (!parou) avisar(motivo(e.error)); };
  // Alguns celulares só encerram, sem resultado e sem erro: sem este aviso parece que o toque não fez nada.
  rec.onend = () => { fim(); if (!respondeu && !parou) avisar(motivo('sem-resposta')); };
  try {
    rec.start(); ouvindo = { parar };
    botao.innerHTML = icone('parar'); botao.setAttribute('aria-label', 'Parar'); botao.setAttribute('aria-pressed', 'true');
    limite = setTimeout(parar, 20000); // o celular para sozinho no silêncio; isto é a garantia
    avisar('Ouvindo… toque no quadrado para parar.');
  } catch (e) { fim(); avisar(motivo(e.name)); }
}

export function ligarVoz(avisar) {
  if (!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)) return;

  const falar = (campo, botao) => ouvir(botao, (dito) => {
    if (!campo.isConnected) return;
    let v = arrumar(dito, tipoDe(campo));
    if (!v) return avisar(campo.type === 'time' ? 'Não entendi a hora.' : 'Não entendi o número.');
    if (campo.tagName === 'TEXTAREA' && campo.value.trim()) v = `${campo.value.trim()} ${v}`;
    campo.value = campo.maxLength > 0 ? v.slice(0, campo.maxLength) : v;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
  }, avisar);

  function por() {
    for (const c of document.querySelectorAll(CAMPOS)) {
      // O campo da tarefa já tem microfone próprio, que entende data e urgência.
      if (c.dataset.voz || c.readOnly || c.disabled || c.closest('.com-mic')?.querySelector('[data-a=falarTarefa]')) continue;
      c.dataset.voz = '1';
      const caixa = document.createElement('span'), botao = document.createElement('button');
      caixa.className = 'com-voz';
      botao.type = 'button'; botao.className = 'voz'; botao.innerHTML = icone('microfone');
      botao.setAttribute('aria-label', 'Falar'); botao.setAttribute('aria-pressed', 'false');
      botao.addEventListener('click', (e) => { e.preventDefault(); falar(c, botao); });
      c.replaceWith(caixa);
      caixa.append(c, botao);
    }
  }
  new MutationObserver(por).observe(document.body, { childList: true, subtree: true });
  por();
}
