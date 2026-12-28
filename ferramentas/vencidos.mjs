// Quem avisar agora (sem rede nem banco, para dar para testar).
import { calcular } from '../app/nucleo.js';

// O sítio fica no horário de Brasília, sem horário de verão.
const instante = (data, hora) => Date.parse(`${data}T${hora || '07:00'}:00-03:00`);
const JANELA = 6 * 3600000; // robô atrasado ainda avisa; coisa velha, não.

export function vencidos(lancamentos, membros, agora) {
  const E = calcular(lancamentos);
  const vence = (quando) => quando <= agora && agora - quando < JANELA;
  const br = (d) => d.split('-').reverse().slice(0, 2).join('/');
  const saida = [];
  for (const t of E.tarefas.values()) {
    if (t.feito || t.apagada || t.arquivado || !t.data) continue;
    if (!vence(instante(t.data, t.hora) - (t.antes || 0) * 60000)) continue;
    const para = membros.filter((m) => t.todos || t.pessoas.includes(m.user_id) || t.grupos.some((g) => (m.grupos || []).includes(g))
      || (!t.pessoas.length && !t.grupos.length && t.de === m.user_id)).map((m) => m.user_id);
    saida.push({ chave: `t|${t.tid}|${t.data}|${t.hora}`, titulo: t.texto, texto: `${br(t.data)}${t.hora ? ` às ${t.hora}` : ''}`, para });
  }
  for (const l of E.lembretes.values()) {
    if (l.feito || !l.data || !vence(instante(l.data, l.hora))) continue;
    const para = membros.filter((m) => m.admin || m.areas?.includes('animais')).map((m) => m.user_id);
    saida.push({ chave: `l|${l.rid}|${l.data}|${l.hora || ''}`, titulo: l.texto, texto: `${br(l.data)}${l.hora ? ` às ${l.hora}` : ''}`, para });
  }
  return saida.filter((a) => a.para.length);
}
