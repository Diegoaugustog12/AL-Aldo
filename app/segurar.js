// Segurar meio segundo em algo cadastrado: modificar, arquivar ou excluir.
import { app, esc, folha, fechar, confirmar, lancar, torrada } from './comum.js';
import * as banco from './banco.js';

// Para cada tipo: onde achar, o que gravar e como abrir para mudar.
const TIPOS = {
  cliente: { mapa: 'clientes', lanc: 'cliente', chave: 'cid', mudar: ['mudarCliente'] },
  animal: { mapa: 'animais', lanc: 'animal', chave: 'aid', tela: 'novoAnimal', excluir: { ativo: false } },
  produto: { mapa: 'produtos', lanc: 'produto', chave: 'pid', tela: 'produto', arquivar: { ativo: false }, excluir: { ativo: false, apagado: true } },
  loja: { mapa: 'lojas', lanc: 'loja', chave: 'fid', tela: 'novaLoja', excluir: { ativo: false } },
  item: { mapa: 'itens', lanc: 'item', chave: 'iid', mudar: ['mudarCompra'], arquivar: { arquivado: true, quer: 0 }, excluir: { ativo: false, quer: 0 } },
  tarefa: { mapa: 'tarefas', lanc: 'tarefa', chave: 'tid', mudar: ['mudarTarefa'], excluir: { apagada: true } },
};
const rotulo = (o) => o.nome || o.texto || '';
const gravar = (tipo, o, dados, aviso) => {
  const t = TIPOS[tipo];
  // Produto e animal precisam do nome para o histórico continuar legível.
  return lancar(t.lanc, { [t.chave]: o[t.chave], ...(tipo !== 'tarefa' && { nome: o.nome }), ...dados }, aviso);
};
const achar = (id) => { const [tipo, chave] = id.split(':'); return [tipo, app.E[TIPOS[tipo].mapa].get(chave)]; };

let acoes = {};
export const ligar = (a) => { acoes = a; };

export function opcoes(id) {
  if (id.startsWith('lanc:')) { acoes.ver({ dataset: { id: id.slice(5) } }); return true; }
  const [tipo, o] = achar(id);
  if (!o) return false;
  const bt = (a, texto, classe) => `<button type="button" class="botao ${classe}" data-a="${a}" data-id="${esc(id)}">${texto}</button>`;
  folha(`<h2>${esc(rotulo(o))}</h2>${bt('itemModificar', 'Modificar', '')}${banco.pode('arquivar') ? bt('itemArquivar', 'Arquivar', 'claro') : ''}${banco.admin() ? bt('itemExcluir', 'Excluir', 'perigo') : ''}`);
  return true;
}

/** Lista fechada no fim da tela; só aparece quando há algo arquivado. */
export const arquivados = (tipo, lista) => lista.length ? `<details class="dias"><summary>Arquivados (${lista.length})</summary><div class="lista">${lista.map((o) => `<button data-a="itemVoltar" data-id="${tipo}:${esc(o[TIPOS[tipo].chave])}"><span>${esc(rotulo(o))}</span><span class="valor">Voltar</span></button>`).join('')}</div></details>` : '';

export const ACOES = {
  itemModificar(b) {
    const [tipo, o] = achar(b.dataset.id), t = TIPOS[tipo];
    fechar();
    if (t.tela) app.ir(t.tela, o[t.chave]); else acoes[t.mudar[0]]({ dataset: { id: o[t.chave] } });
  },
  async itemArquivar(b) {
    const [tipo, o] = achar(b.dataset.id);
    fechar();
    if (tipo === 'cliente' && o.deve > 0) return torrada('Está devendo. Receba antes de arquivar.');
    if (tipo === 'animal') app.tirarDaCesta?.(o.aid);
    await gravar(tipo, o, TIPOS[tipo].arquivar || { arquivado: true }, 'Arquivado');
  },
  async itemVoltar(b) {
    const [tipo, o] = achar(b.dataset.id);
    await gravar(tipo, o, tipo === 'produto' ? { ativo: true } : { arquivado: false }, 'De volta');
  },
  itemExcluir(b) {
    const [tipo, o] = achar(b.dataset.id);
    fechar();
    // Cliente com compras fica no caderno: só quem nunca comprou pode sumir.
    if (tipo === 'cliente') {
      if (o.historico.length || app.E.vendas.some((v) => v.dados.cid === o.cid)) return torrada('Já comprou. Use Arquivar.');
      return acoes.excluirCliente({ dataset: { id: o.cid } });
    }
    confirmar(`Excluir “${rotulo(o)}”?`, 'O histórico continua guardado.', 'Excluir', async () => {
      if (tipo === 'animal' || tipo === 'produto') app.tirarDaCesta?.(o[TIPOS[tipo].chave]);
      await gravar(tipo, o, TIPOS[tipo].excluir, 'Excluído');
    });
  },
};
