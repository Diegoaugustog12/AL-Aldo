// Microfone em todo campo de digitar. Entra sozinho em cada tela nova.
import { icone } from './icones.js';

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

export function arrumar(dito, tipo) {
  const t = dito.trim();
  if (tipo === 'numero') return emNumero(t);
  if (tipo === 'telefone') return t.replace(/\D/g, '');
  if (tipo === 'email') return t.toLowerCase().replace(/\s*arroba\s*/g, '@').replace(/\s+ponto\s+/g, '.').replace(/\s+/g, '');
  const limpo = t.replace(/\.$/, '');
  return limpo ? limpo[0].toUpperCase() + limpo.slice(1) : '';
}

const tipoDe = (c) => c.type === 'email' ? 'email' : c.type === 'tel' || c.inputMode === 'tel' ? 'telefone'
  : c.type === 'number' || ['decimal', 'numeric'].includes(c.inputMode) ? 'numero' : 'texto';

// Senha fica de fora: ninguém deve dizer senha em voz alta.
const CAMPOS = 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=tel], input[type=number], textarea';

export function ligarVoz(avisar) {
  const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Ouvido) return;
  let ouvindo = null;

  function falar(campo, botao) {
    if (ouvindo) return ouvindo.stop();
    const rec = new Ouvido(), parar = () => { ouvindo = null; botao.setAttribute('aria-pressed', 'false'); };
    rec.lang = 'pt-BR';
    rec.onresult = (e) => {
      if (!campo.isConnected) return;
      let v = arrumar(e.results[0][0].transcript, tipoDe(campo));
      if (!v) return avisar('Não entendi o número.');
      if (campo.tagName === 'TEXTAREA' && campo.value.trim()) v = `${campo.value.trim()} ${v}`;
      campo.value = campo.maxLength > 0 ? v.slice(0, campo.maxLength) : v;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      campo.dispatchEvent(new Event('change', { bubbles: true }));
    };
    rec.onerror = (e) => avisar(e.error === 'not-allowed' ? 'Libere o microfone para o app.' : e.error === 'network' ? 'Para falar precisa de internet.' : 'Não entendi. Tente de novo ou use o microfone do teclado.');
    rec.onend = parar;
    try { rec.start(); ouvindo = rec; botao.setAttribute('aria-pressed', 'true'); avisar('Ouvindo… toque para parar.'); } catch { parar(); }
  }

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
