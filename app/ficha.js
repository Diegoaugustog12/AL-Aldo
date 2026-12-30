// Cadastro do animal: o que aparece para cada bicho, e os campos de origem e detalhes.
import { lerNumero, reais } from './nucleo.js';
import * as saude from './vacinas.js';
import { app, simples, esc, campo, fichas, grupo, num, emTexto, dataBr, torrada } from './comum.js';

/** Que partes do cadastro servem para este animal. */
const serve = (a) => ({
  um: !a.lote,
  ave: /galinha|frango|galo|pato|ganso|marreco|peru|codorna/.test(simples(`${a.especie} ${app.E.categorias.get(`bicho:${a.especie}`)?.nome || ''}`)),
  leite: !a.lote && a.sexo !== 'm' && ['bovino', 'cabra'].includes(saude.tipoDe(a.especie)) && !saude.filhote(a),
  comprou: a.veio === 'comprou',
});
export const parte = (a, nome, html) => `<div class="parte" data-se="${nome}" ${serve(a)[nome] ? '' : 'hidden'}>${html}</div>`;

export const campoOrigem = (a) => `${grupo('Como chegou?', fichas('veio', { aqui: 'Nasceu aqui', comprou: 'Comprei', '': 'Não sei' }, a.veio || ''))}
  ${parte(a, 'comprou', `${campo('Quando comprou (data ou só o ano)', 'comprado', `placeholder="10/03/2025 ou 2025" value="${saude.escreverData(a.comprado, a.compradoAno)}"`)}
  ${campo('Quanto pagou (só para anotar)', 'pago', `${num} value="${emTexto(a.pago, 100, 2)}"`)}`)}`;

export const campoDetalhes = (a) => `${campo('Raça', 'raca', `maxlength="30" placeholder="Ex.: Girolando" value="${esc(a.raca)}"`)}
  ${parte(a, 'um', `${campo('Cor ou sinais', 'cor', `maxlength="40" value="${esc(a.cor)}"`)}${campo('Peso (kg)', 'peso', `inputmode="decimal" value="${emTexto(a.peso, 1000, 0)}"`)}`)}`;

/** Lê origem e detalhes; null quando algo não dá para entender. */
export function lerFicha(f, d) {
  const veio = f.elements.veio.value, comprou = veio === 'comprou';
  const texto = comprou ? f.elements.comprado.value.trim() : '', quando = texto ? saude.lerQuando(texto) : null;
  if (texto && !quando) return torrada('Compra: escreva 10/03/2025 ou só o ano.') ?? null;
  const valor = (nome, tipo) => { const t = f.elements[nome].value.trim(); return t ? lerNumero(t, tipo) : 0; };
  const pago = comprou ? valor('pago', 'dinheiro') : 0, peso = d.lote ? 0 : valor('peso', 'peso');
  if (pago == null || peso == null) return torrada('Confira o número.') ?? null;
  return { veio, comprado: quando?.data || '', compradoAno: !!quando?.soAno, pago, peso,
    brinco: d.lote ? '' : f.elements.brinco.value.trim(), raca: f.elements.raca.value.trim(), cor: d.lote ? '' : f.elements.cor.value.trim() };
}

/** Linhas da aba Resumo. */
export function dadosDoAnimal(a) {
  const quando = a.comprado ? (a.compradoAno ? a.comprado.slice(0, 4) : dataBr(a.comprado)) : '';
  const linhas = [['Brinco', a.brinco], ['Raça', a.raca], ['Cor ou sinais', a.cor], ['Peso', a.peso ? `${emTexto(a.peso, 1000, 0)} kg` : ''],
    ['Origem', a.veio === 'comprou' ? ['Comprado', quando, a.pago ? reais(a.pago) : ''].filter(Boolean).join(' · ') : a.veio === 'aqui' ? 'Nasceu aqui' : '']].filter(([, v]) => v);
  return linhas.length ? `<div class="carta">${linhas.map(([r, v]) => `<div class="linha"><span class="apoio">${r}</span><b>${esc(v)}</b></div>`).join('')}</div>` : '';
}

// Muda o bicho, o sexo, o nascimento ou a origem: só fica o que serve.
document.addEventListener('change', (ev) => {
  const f = ev.target.form;
  if (f?.dataset.f !== 'animal' || !['especie', 'sexo', 'nasc', 'lote', 'veio'].includes(ev.target.name)) return;
  const q = saude.lerQuando(f.elements.nasc.value);
  const s = serve({ especie: f.elements.especie.value === 'novo' ? f.elements.bicho.value : f.elements.especie.value, sexo: f.elements.sexo.value, nasc: q?.data, nascAno: q?.soAno,
    lote: f.elements.lote ? f.elements.lote.value === 'grupo' && /galinha|frango|galo|pato|ganso|marreco|peru|codorna/.test(simples(f.elements.especie.value)) : f.dataset.lote === '1', veio: f.elements.veio.value });
  for (const el of f.querySelectorAll('[data-se]')) el.hidden = !s[el.dataset.se];
});
