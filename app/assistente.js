// Botão do canto: pergunta por texto ou voz e o app responde com os dados dele. Sem custo e sem internet.
// Com a chave de uma IA (Muse), o que ele não entende aqui passa a ir para ela.
import { diaLocal, resumo, reais, quantia } from './nucleo.js';
import * as banco from './banco.js';
import { app, esc, simples, campo, folha, fechar, lancar } from './comum.js';
import { entender } from './fala.js';
import { lerPedido, assunto } from './lerPedido.js';
import * as encomendas from './encomendas.js';
import * as tarefas from './tarefas.js';
import * as mensagem from './mensagem.js';

const produtos = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false);
const lista = (l, nada) => (l.length ? l.map((x) => `• ${x}`).join('\n') : nada);
const inicioDoDia = () => new Date(`${diaLocal()}T00:00`).getTime();
const SEM = 'Seu acesso não mostra isso.';

/** Devolve { texto } para responder, ou { tarefa } / { pedido } para confirmar antes de gravar. */
export function responder(pergunta) {
  const t = simples(pergunta);
  const nova = pergunta.trim().match(/^(?:anota(?:r)?|lembr(?:a|e|ar)(?:[- ]me)?(?: de)?|tarefa|preciso)\s*:?\s+(.+)/i);
  if (nova) { const d = entender(nova[1]); if (d.texto) return { tarefa: d }; }
  if (/\b(quero|queria|manda|separa|encomenda)\b/.test(t) && assunto(pergunta, lerPedido(pergunta, produtos()).size > 0) === 'pedido' && banco.pode('encomendas')) return { pedido: pergunta };
  if (/deve|devendo|fiado|receber/.test(t)) {
    if (!banco.pode('dinheiro')) return { texto: SEM };
    const todos = [...app.E.clientes.values()].filter((c) => c.deve > 0).sort((a, b) => b.deve - a.deve);
    const um = todos.find((c) => ` ${t} `.includes(` ${simples(c.nome.split(' ')[0])} `));
    return { texto: um ? `${um.nome} deve ${reais(um.deve)}.` : lista(todos.map((c) => `${c.nome}: ${reais(c.deve)}`), 'Ninguém está devendo.') };
  }
  if (/vend/.test(t)) {
    if (!banco.pode('dinheiro')) return { texto: SEM };
    const r = resumo(app.E, inicioDoDia(), Date.now() + 60000);
    return { texto: `Hoje: ${reais(r.vendeu)} em ${r.numVendas} ${r.numVendas === 1 ? 'venda' : 'vendas'}.` };
  }
  if (/entreg|encomenda|pedido/.test(t)) {
    if (!banco.pode('encomendas')) return { texto: SEM };
    return { texto: lista(encomendas.abertas().map((e) => `${e.data.slice(8)}/${e.data.slice(5, 7)} ${encomendas.nomeDe(e)}: ${encomendas.oQue(e)}`), 'Nenhuma encomenda aberta.') };
  }
  if (/tarefa|fazer|hoje tem/.test(t)) return { texto: lista(tarefas.abertas().slice(0, 10).map((x) => x.texto), 'Nenhuma tarefa esperando.') };
  const ditos = produtos().filter((p) => t.includes(simples(p.nome)) || t.includes(simples(p.nome.split(' ')[0])));
  if (ditos.length) return { texto: lista(ditos.map((p) => `${p.nome}: tem ${quantia(p.estoque, p.un)}${p.preco ? `, ${reais(p.preco)} / ${p.un}` : ''}`)) };
  if (/estoque|acaband/.test(t)) return { texto: lista(produtos().filter((p) => p.minimo && p.estoque <= p.minimo).map((p) => `${p.nome}: ${quantia(p.estoque, p.un)}`), 'Nada acabando.') };
  return { texto: 'Ainda não sei isso. Posso dizer: quem deve, vendas de hoje, encomendas, tarefas, estoque. E anoto: "lembrar de comprar ração amanhã".' };
}

export function abrir(resposta = '') {
  folha(`<h2>Assistente</h2>${resposta ? `<p class="resposta" role="status">${esc(resposta)}</p>` : '<p class="apoio">Escreva ou toque no microfone. Ex.: quem me deve?</p>'}
    ${campo('Pergunte', 'pergunta', 'maxlength="200" required')}<button class="botao">Perguntar</button>`, (f) => {
    const r = responder(f.elements.pergunta.value);
    if (r.pedido) { fechar(); return mensagem.receber(r.pedido); }
    if (!r.tarefa) return abrir(r.texto);
    const d = r.tarefa;
    folha(`<h2>Anotar tarefa?</h2><p>${esc(d.texto)} · ${d.data.slice(8)}/${d.data.slice(5, 7)}</p><button class="botao">Anotar</button>`, async () => {
      fechar();
      await lancar('tarefa', { tid: banco.novoId(), texto: d.texto, data: d.data, antes: 0, prioridade: d.prioridade, itens: d.itens.map((nome) => ({ nome, ok: false })), de: banco.meuId(), todos: false, grupos: [], pessoas: [] }, 'Tarefa anotada');
    });
  });
}
