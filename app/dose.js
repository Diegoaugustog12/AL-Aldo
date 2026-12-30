// Anotar uma vacina ou remédio de um animal: quando, a que horas e se repete.
import { app, esc, campo, grupo, fichas, folha, fechar, torrada, lancarVarios, dataBr } from './comum.js';
import { diaLocal, somarDias } from './nucleo.js';
import * as banco from './banco.js';
import { campoRemedio } from './biblioteca.js';
import { lerQuando, escreverData, tipoDe } from './vacinas.js';

const UNIDADE = { 1: 'dias', 7: 'semanas', 30: 'meses' };
const periodo = (rotulo, nome, n, un) => `<div class="duas">${campo(rotulo, nome, `inputmode="numeric" value="${n}"`)}<label class="campo">&nbsp;<select name="${nome}Un">${Object.entries(UNIDADE).map(([k, t]) => `<option value="${k}" ${Number(k) === un ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>`;

/** O aviso que se repete, ou null (e avisa) se os números não fecharem. */
function repeticao(f, data, hora, remedio, aid, tid) {
  const cada = Number(f.elements.cada.value) * Number(f.elements.cadaUn.value), por = Number(f.elements.por.value) * Number(f.elements.porUn.value);
  if (!Number.isInteger(cada) || !Number.isInteger(por) || cada < 1 || por < 1 || por > 3650) return torrada('Confira de quanto em quanto tempo e por quanto tempo.') ?? null;
  const ate = somarDias(data, por);
  let prox = somarDias(data, cada);
  while (prox < diaLocal()) prox = somarDias(prox, cada);
  if (prox > ate) return torrada('Com esse tempo não há outra dose. Aumente o "por".') ?? null;
  const vezes = Math.floor((Date.parse(ate) - Date.parse(prox)) / 86400000 / cada) + 1;
  return { rid: banco.novoId(), de: tid, texto: `Repetir ${remedio}`, data: prox, hora: hora || '07:00', cada: cada * 24, ate, vezes, aids: [aid], remedio };
}

export function folhaDose(a, x) {
  folha(`<h2>${esc(a.nome)}: ${x ? esc(x.nome) : 'vacina ou remédio'}</h2>
    ${campoRemedio('nome', tipoDe(a.especie), x?.nome || '', x ? 'readonly' : 'required')}
    ${campo('Quando? (data ou só o ano)', 'quando', `value="${escreverData(diaLocal())}"`, 'Se não lembra, apague e salve.')}
    <label class="campo">Hora (se quiser)<input type="time" name="hora"></label>
    <label class="opcao"><input type="checkbox" data-abre="repete"> Repetir e me lembrar</label>
    <div data-so="repete" hidden>${periodo('A cada', 'cada', 1, 7)}${periodo('Por', 'por', 3, 30)}
      <label class="opcao"><input type="checkbox" name="agenda"> Pôr na agenda do celular</label></div>
    <button class="botao">${x ? 'Marcar como dada' : 'Salvar'}</button>`, async (f) => {
    const nome = f.elements.nome.value.trim(); if (!nome) return;
    const texto = f.elements.quando.value.trim(), q = texto ? lerQuando(texto) : { data: diaLocal(), semData: true };
    if (!q) return torrada('Escreva a data (10/03/2025) ou só o ano.');
    const tid = banco.novoId(), hora = f.elements.hora.value, repete = f.querySelector('[data-abre=repete]').checked;
    if (repete && (q.semData || q.soAno)) return torrada('Para lembrar, escreva o dia completo.');
    const l = repete ? repeticao(f, q.data, hora, nome, a.aid, tid) : null;
    if (repete && !l) return;
    const varios = [{ tipo: 'tratamento', dados: { tid, remedio: nome, aids: [a.aid], carencia: '', ...q, ...(hora && { hora }), ...(x && { vac: x.k }) } }];
    if (l) varios.push({ tipo: 'lembrete', dados: l });
    // A dose nova resolve o aviso antigo do mesmo remédio neste animal.
    for (const [rid, velho] of app.E.lembretes) if (!velho.feito && velho.remedio?.toLowerCase() === nome.toLowerCase() && velho.aids.every((i) => i === a.aid)) varios.push({ tipo: 'lembrete', dados: { rid, feito: true, de: tid } });
    const agenda = l && f.elements.agenda.checked;
    fechar();
    if (await lancarVarios(varios, l ? `Anotado. Próxima: ${dataBr(l.data)}` : `${nome}: anotada`) && agenda) app.calendario(l);
  });
}
