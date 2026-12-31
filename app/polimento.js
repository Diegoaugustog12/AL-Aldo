// Regras para o app parecer rápido e perdoar o jeito de digitar: telefone arrumado sozinho,
// aviso de erro no próprio campo e botão que mostra que está trabalhando.
const $$ = (s, onde) => [...onde.querySelectorAll(s)];

export function telefone(valor) {
  let n = valor.replace(/\D/g, '');
  if (n.length > 11 && n.startsWith('55')) n = n.slice(2);
  return n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : n.length === 10 ? `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}` : valor;
}
const ehTelefone = (c) => c.type === 'tel' || c.inputMode === 'tel';

export function erroDe(c) {
  const v = c.value.trim();
  if (!v) return '';
  if (c.type === 'email') return /^\S+@\S+\.\S+$/.test(v) ? '' : 'Confira o e-mail. Ex.: nome@gmail.com';
  if (ehTelefone(c)) return v.replace(/\D/g, '').length < 10 ? 'Faltam números. Coloque o DDD.' : '';
  if (c.minLength > 0 && v.length < c.minLength) return `Falta${c.minLength - v.length > 1 ? 'm' : ''} ${c.minLength - v.length}.`;
  if (c.name === 'repete') return v === c.form.elements.senha?.value ? '' : 'Está diferente da primeira.';
  return '';
}
function avisar(c) {
  const onde = c.closest('label.campo'), texto = erroDe(c);
  if (!onde) return;
  let p = onde.querySelector('.erro-campo');
  if (!p && texto) { p = document.createElement('small'); p.className = 'erro-campo'; p.setAttribute('role', 'alert'); onde.append(p); }
  if (p) p.textContent = texto;
  if (!texto) p?.remove();
  c.setAttribute('aria-invalid', String(Boolean(texto)));
}

export function ligarCampos() {
  document.addEventListener('focusout', (e) => {
    const c = e.target;
    if (!(c instanceof HTMLInputElement)) return;
    if (ehTelefone(c)) c.value = telefone(c.value);
    if (c.type === 'email' || ehTelefone(c) || c.minLength > 0) avisar(c);
  });
  // Enquanto conserta, o aviso some na hora em que fica certo.
  document.addEventListener('input', (e) => { const c = e.target; if (c.getAttribute?.('aria-invalid') === 'true') avisar(c); });
}

/** Demorou mais de 0,1 s: o botão diz o que está fazendo. Devolve a função que desfaz. */
export function ocupar(form, botao) {
  botao ||= $$('button.botao', form).find((b) => b.type === 'submit');
  if (!botao) return () => {};
  const antes = botao.textContent, acao = /login|cadastro_/.test(form.dataset.f) ? 'Entrando…' : 'Salvando…';
  const relogios = [setTimeout(() => { botao.textContent = acao; botao.disabled = true; }, 100),
    setTimeout(() => { botao.textContent = 'Quase lá, internet lenta…'; }, 4000)];
  return () => { relogios.forEach(clearTimeout); if (botao.textContent !== antes) { botao.textContent = antes; botao.disabled = false; } };
}
