// Compras: preços por fornecedor, lista do que precisa e pedido pronto para o WhatsApp.
import { cotar, sobra, diaLocal, diasAte, quantia, lerNumero, UNIDADES } from './nucleo.js';
import * as banco from './banco.js';
import { app, $, esc, dia, icone, fichas, grupo, campo, num, emTexto, vazio, busca, achavel, nada, folha, fechar, torrada, lancar, lancarVarios, precisaNumero, dinheiro, compartilhar, autor, simples, linkZap, confirmar, escolha } from './comum.js';
import { abas } from './sitio.js';
import { arquivados } from './segurar.js';

export const acabando = () => itens().filter((i) => { const x = sobra(i); return x && x.dias != null && x.dias <= 7; });
export function textoSobra(i) {
  const x = sobra(i);
  if (!x) return '';
  return `Em casa: ${quantia(x.qtd, i.un)}${x.dias == null ? '' : ` · dá ${x.dias} ${x.dias === 1 ? 'dia' : 'dias'}`}`;
}
const abasCompras = (a) => abas(a, { lista: 'Lista', precos: 'Preços', fornecedores: 'Fornecedores' });
const itens = () => [...app.E.itens.values()].filter((i) => i.ativo !== false && !i.arquivado).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const lojas = () => [...app.E.lojas.values()].filter((l) => l.ativo !== false && !l.arquivado).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
// Vai junto no item, então os dois celulares veem a mesma lista.
const naLista = () => new Map(itens().filter((i) => i.quer > 0).map((i) => [i.iid, i.quer]));
const querer = (iid, quer) => ({ tipo: 'item', dados: { iid, quer } });
const porUnidade = (p, un) => `${dinheiro((p.preco * 1000) / p.tam)}/${un}`;

function planejar() {
  const lista = naLista();
  const escolhidos = [...lista].map(([iid, qtd]) => ({ item: app.E.itens.get(iid), qtd })).filter((x) => x.item);
  const porLoja = new Map(), semPreco = [];
  for (const x of escolhidos) {
    const [melhor] = cotar(app.E, x.item.iid, x.qtd);
    if (!melhor) { semPreco.push(x); continue; }
    if (!porLoja.has(melhor.fid)) porLoja.set(melhor.fid, []);
    porLoja.get(melhor.fid).push({ ...x, ...melhor });
  }
  // Também mostra quanto sairia comprando tudo num lugar só.
  const unicas = lojas().map((l) => {
    const achados = escolhidos.map((x) => cotar(app.E, x.item.iid, x.qtd).find((c) => c.fid === l.fid));
    return achados.every(Boolean) ? { loja: l, total: achados.reduce((s, c) => s + c.total, 0) } : null;
  }).filter(Boolean).sort((a, b) => a.total - b.total);
  return { escolhidos, porLoja, semPreco, unica: unicas[0] };
}
const linhaPedido = (x) => `- ${x.item.nome}: ${x.tam !== 1000 ? `${x.pacotes} x ${quantia(x.tam, x.item.un)}` : quantia(x.qtd, x.item.un)}`;
const textoPedido = (xs) => `Olá! Aqui é ${autor()}, do sítio. Quero pedir:\n\n${xs.map(linhaPedido).join('\n')}\n\nPode confirmar o preço e quando fica pronto? Obrigado!`;

export const TELAS = {
  lista() {
    const todos = itens(), lista = naLista(), { escolhidos, porLoja, semPreco, unica } = planejar();
    if (!todos.length) return { titulo: 'Compras', corpo: `${abasCompras('lista')}${vazio('compras', 'Primeiro cadastre um fornecedor e o que você compra nele, com o preço.', 'Anotar um preço', 'preco')}${arquivados('item', [...app.E.itens.values()].filter((i) => i.arquivado && i.ativo !== false))}` };
    const total = [...porLoja.values()].flat().reduce((s, x) => s + x.total, 0);
    return { titulo: 'Compras', corpo: `${abasCompras('lista')}
      <h2>O que precisa comprar?</h2>${busca('lista', 'Procurar item')}
      <div class="lista">${todos.map((i) => `<button data-a="querer" data-id="${i.iid}" data-segurar="item:${i.iid}" ${achavel('lista', i.nome)} class="${lista.has(i.iid) ? 'marcado' : ''}">
        <span>${esc(i.nome)}<small>${textoSobra(i) || (lista.has(i.iid) ? 'Toque para mudar' : 'Toque para pôr na lista')}</small></span><span class="valor">${lista.has(i.iid) ? quantia(lista.get(i.iid), i.un) : '+'}</span></button>`).join('')}</div>${nada('lista')}
      ${arquivados('item', [...app.E.itens.values()].filter((i) => i.arquivado && i.ativo !== false))}
      ${escolhidos.length ? `<h2>Onde sai mais barato</h2>
        ${[...porLoja].map(([fid, xs]) => { const l = app.E.lojas.get(fid); return `<div class="carta"><div class="linha"><b>${esc(l.nome)}</b><b>${dinheiro(xs.reduce((s, x) => s + x.total, 0))}</b></div>
          ${xs.map((x) => `<div class="linha apoio"><span>${esc(x.item.nome)} · ${quantia(x.qtd, x.item.un)}${diasAte(diaLocal(new Date(x.quando))) < -30 ? ' · preço antigo' : ` · preço de ${dia(x.quando)}`}</span><span>${dinheiro(x.total)}</span></div>`).join('')}
          <button class="botao" data-a="pedir" data-id="${fid}">Ver pedido para o WhatsApp</button></div>`; }).join('')}
        ${semPreco.length ? `<div class="carta aviso"><b>Sem preço anotado</b><span>${semPreco.map((x) => esc(x.item.nome)).join(', ')}</span><button class="botao claro" data-a="ir" data-tela="preco">Anotar preço</button></div>` : ''}
        ${porLoja.size > 1 ? `<div class="carta"><div class="linha"><span>Total nas ${porLoja.size} lojas</span><b>${dinheiro(total)}</b></div>${unica ? `<div class="linha"><span>Tudo só na ${esc(unica.loja.nome)}</span><b>${dinheiro(unica.total)}</b></div>` : ''}<span class="apoio">Conte também a viagem e o frete.</span></div>` : ''}
        <div class="duas"><button class="botao claro" data-a="comprado">Já comprei</button><button class="botao claro" data-a="limparLista">Limpar lista</button></div>` : ''}` };
  },

  precos() {
    const todos = itens();
    return { titulo: 'Compras', corpo: `${abasCompras('precos')}<button class="botao" data-a="ir" data-tela="preco">Anotar um preço</button>
      ${todos.length ? `${busca('precos', 'Procurar item')}${todos.map((i) => { const c = cotar(app.E, i.iid, 1000).sort((a, b) => a.preco / a.tam - b.preco / b.tam);
        return `<div class="carta" ${achavel('precos', i.nome)}><h2>${esc(i.nome)}</h2><button class="botao claro" data-a="tenho" data-id="${i.iid}">${textoSobra(i) || 'Anotar quanto tem em casa'}</button>${c.map((p, k) => `<div class="linha"><span>${esc(app.E.lojas.get(p.fid).nome)}<small>${quantia(p.tam, i.un)} por ${dinheiro(p.preco)} · ${dia(p.quando)}</small></span><span class="${k ? '' : 'barato'}">${porUnidade(p, i.un)}</span></div>`).join('') || '<span class="apoio">Sem preço</span>'}
          <button class="botao claro" data-a="ir" data-tela="preco" data-id="${i.iid}">Anotar preço deste</button><button class="link" data-a="mudarCompra" data-id="${i.iid}">Mudar ou excluir</button></div>`; }).join('')}${nada('precos')}` : '<p class="apoio">Anote quanto custa cada coisa em cada loja.</p>'}` };
  },

  preco({ id }) {
    const i = app.E.itens.get(id);
    if (!lojas().length) return { titulo: 'Anotar preço', corpo: vazio('loja', 'Cadastre primeiro o fornecedor, com o WhatsApp.', 'Cadastrar fornecedor', 'novaLoja') };
    return { titulo: 'Anotar preço', formulario: true, corpo: `<form data-f="preco">
      ${campo('O que é', 'nome', `required maxlength="40" list="nomes-itens" value="${esc(i?.nome)}" placeholder="Ex.: Ração de galinha, Coalho"`)}
      <datalist id="nomes-itens">${itens().map((x) => `<option value="${esc(x.nome)}">`).join('')}</datalist>
      ${grupo('Mede em', fichas('un', { kg: 'quilo', L: 'litro', un: 'unidade' }, i?.un || ''))}
      ${escolha('Em qual fornecedor', fichas('fid', [...lojas().map((l) => [l.fid, l.nome]), ['novo', '+ Adicionar']], lojas().length === 1 ? lojas()[0].fid : ''))}
      <div data-so="fid" hidden>${campo('Nome do fornecedor', 'fnome', 'maxlength="40"')}${campo('WhatsApp com DDD (se tiver)', 'ftel', 'type="tel" maxlength="20"')}</div>
      ${campo('Tamanho da embalagem', 'tam', 'inputmode="decimal" required placeholder="25"', 'Saco de 25 kg é 25. Frasco de meio litro é 0,5.')}
      ${campo('Preço da embalagem (R$)', 'preco', `${num} required`)}
      <button class="botao">Salvar</button></form>` };
  },

  fornecedores() {
    return { titulo: 'Fornecedores', corpo: `${abasCompras('fornecedores')}<button class="botao" data-a="ir" data-tela="novaLoja">Cadastrar fornecedor</button>
      ${lojas().length ? `${busca('lojas', 'Procurar fornecedor')}<div class="lista">${lojas().map((l) => `<button data-a="ir" data-tela="novaLoja" data-id="${l.fid}" data-segurar="loja:${l.fid}" ${achavel('lojas', l.nome)}><span>${esc(l.nome)}<small>${esc(l.tel)}</small></span><span class="valor">Mudar</span></button>`).join('')}</div>${nada('lojas')}` : '<p class="apoio">Nenhum fornecedor ainda.</p>'}${arquivados('loja', [...app.E.lojas.values()].filter((l) => l.arquivado && l.ativo !== false))}` };
  },

  novaLoja({ id }) {
    const l = app.E.lojas.get(id) || {};
    return { titulo: id ? 'Mudar fornecedor' : 'Novo fornecedor', formulario: true, corpo: `<form data-f="loja">
      ${campo('Nome do fornecedor', 'nome', `required maxlength="40" value="${esc(l.nome)}"`)}
      ${campo('WhatsApp com DDD', 'tel', `type="tel" required maxlength="20" value="${esc(l.tel)}" placeholder="(24) 99999-9999"`)}
      <button class="botao">Salvar</button>${id ? `<button type="button" class="link perigo" data-a="excluirLoja" data-id="${id}">Excluir fornecedor</button>` : ''}</form>` };
  },
};

export const ACOES = {
  excluirLoja(b) {
    const l = app.E.lojas.get(b.dataset.id);
    confirmar(`Excluir ${l.nome}?`, 'O histórico continua guardado.', 'Excluir', async () => {
      if (await lancar('loja', { fid: l.fid, ativo: false }, 'Fornecedor excluído')) app.concluir();
    });
  },
  mudarCompra(b) {
    const i = app.E.itens.get(b.dataset.id);
    folha(`<h2>Mudar item</h2>${campo('Nome', 'nome', `required maxlength="40" value="${esc(i.nome)}"`)}<button class="botao">Salvar</button><button type="button" class="botao perigo" data-a="excluirCompra" data-id="${i.iid}">Excluir item</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      if (itens().some((x) => x.iid !== i.iid && simples(x.nome) === simples(nome))) return torrada('Já existe um item com esse nome.');
      fechar(); await lancar('item', { iid: i.iid, nome }, 'Item mudado');
    });
  },
  excluirCompra(b) {
    const i = app.E.itens.get(b.dataset.id);
    confirmar(`Excluir ${i.nome}?`, 'Sai dos preços e da lista.', 'Excluir', () => lancar('item', { iid: i.iid, ativo: false, quer: 0 }, 'Item excluído'));
  },
  querer(b) {
    const i = app.E.itens.get(b.dataset.id), lista = naLista();
    folha(`<h2>${esc(i.nome)}</h2>${campo(`Quanto precisa (${UNIDADES[i.un]})`, 'qtd', `inputmode="decimal" required value="${lista.has(i.iid) ? emTexto(lista.get(i.iid), 1000, 0) : '1'}"`)}<button class="botao">Pôr na lista</button>
      <button type="button" class="botao claro" data-a="tenho" data-id="${i.iid}">Anotar quanto tem em casa</button>
      ${lista.has(i.iid) ? `<button type="button" class="botao perigo" data-a="tirarDaLista" data-id="${i.iid}">Tirar da lista</button>` : ''}`, (f) => {
      const q = precisaNumero(f, 'qtd', i.un === 'un' ? 'inteiro' : 'peso'); if (q == null) return;
      fechar(); return lancarVarios([querer(i.iid, q)], 'Na lista');
    });
  },
  tenho(b) {
    const i = app.E.itens.get(b.dataset.id), x = sobra(i);
    folha(`<h2>${esc(i.nome)} em casa</h2>${campo(`Quanto tem agora (${UNIDADES[i.un]})`, 'tem', `inputmode="decimal" required value="${x ? emTexto(x.qtd, 1000, 0) : ''}"`)}
      ${campo(`Gasta por dia (${UNIDADES[i.un]})`, 'porDia', `inputmode="decimal" value="${i.porDia ? emTexto(i.porDia, 1000, 0) : ''}"`, 'O app avisa quando faltarem 7 dias.')}<button class="botao">Salvar</button>`, async (f) => {
      const tem = precisaNumero(f, 'tem', 'peso', 0); if (tem == null) return;
      let porDia = 0;
      if (f.elements.porDia.value.trim()) { porDia = precisaNumero(f, 'porDia', 'peso', 0); if (porDia == null) return; }
      fechar(); await lancar('item', { iid: i.iid, tem, porDia, contado: diaLocal() }, 'Anotado');
    });
  },
  async tirarDaLista(b) { fechar(); await lancarVarios([querer(b.dataset.id, 0)], 'Tirado da lista'); },
  async limparLista() { await lancarVarios([...naLista().keys()].map((iid) => querer(iid, 0)), 'Lista limpa'); },
  pedir(b) {
    const l = app.E.lojas.get(b.dataset.id), texto = textoPedido(planejar().porLoja.get(l.fid));
    folha(`<h2>Pedido para ${esc(l.nome)}</h2><label class="campo">Pode mudar o texto<textarea name="texto" rows="9">${esc(texto)}</textarea></label>
      <a class="botao" id="zap" target="_blank" rel="noopener" href="${esc(linkZap(l.tel, texto))}">Abrir no WhatsApp</a>`);
    $('[name=texto]').oninput = (e) => { $('#zap').href = linkZap(l.tel, e.target.value); };
  },
  comprado() {
    const { porLoja } = planejar();
    const total = [...porLoja.values()].flat().reduce((s, x) => s + x.total, 0);
    folha(`<h2>Quanto pagou?</h2>${campo('Valor total (R$)', 'valor', `${num} required value="${total ? emTexto(total, 100, 2) : ''}"`)}${grupo('Como pagou', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'pix'))}${grupo('Foi para', fichas('area', { sitio: 'O sítio', ...(banco.pode('dinheiro') && { loja: 'A loja' }) }, 'sitio'))}<button class="botao">Lançar despesa</button>`, async (f) => {
      const valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return;
      const plano = planejar(), comprados = plano.porLoja.size ? [...plano.porLoja.values()].flat() : plano.escolhidos;
      const descricao = `Compra: ${comprados.map((x) => x.item.nome).join(', ')}`.slice(0, 120);
      const forma = f.elements.forma.value, area = f.elements.area.value;
      const { escolhidos, porLoja, semPreco } = planejar();
      // O que tem estoque acompanhado já soma o que chegou.
      const chegou = (porLoja.size ? [...porLoja.values()].flat() : escolhidos).filter((x) => x.item.tem != null).map((x) => ({ iid: x.item.iid, qtd: x.pacotes ? x.pacotes * x.tam : x.qtd }));
      fechar();
      // Item sem preço não entrou na conta, então continua na lista.
      const sairam = porLoja.size ? [...porLoja.values()].flat().map((x) => x.item.iid) : escolhidos.map((x) => x.item.iid);
      const feitas = await lancarVarios([{ tipo: 'despesa', dados: { descricao, valor, forma, area, ...(chegou.length && { chegou }) } }, ...sairam.map((iid) => querer(iid, 0))]);
      if (!feitas) return;
      torrada(semPreco.length && porLoja.size ? `Lançado. Ficou na lista: ${semPreco.map((x) => x.item.nome).join(', ')}` : 'Despesa lançada', 'Desfazer', async () => {
        if (await lancarVarios(feitas.map((x) => ({ tipo: 'anula', dados: { alvo: x.id } })))) torrada('Desfeito');
      });
    });
  },
  // Do lembrete de vacina direto para a lista de compras.
  async comprarRemedio(b) {
    const l = app.E.lembretes.get(b.dataset.id);
    let i = itens().find((x) => simples(x.nome) === simples(l.remedio));
    if (!i) { i = { iid: banco.novoId(), nome: l.remedio, un: 'un' }; if (!(await lancar('item', i))) return; }
    if (naLista().has(i.iid) || await lancarVarios([querer(i.iid, 1000)])) torrada('Está na lista de compras', 'Ver lista', () => app.ir('lista'));
  },
};

export const FORMULARIOS = {
  async preco(f) {
    const nome = f.elements.nome.value.trim();
    let fid = f.elements.fid.value;
    if (!nome) return;
    if (!fid) return torrada('Escolha o fornecedor.');
    let novaLojaDados = null;
    if (fid === 'novo') {
      const fnome = f.elements.fnome.value.trim(); if (!fnome) return torrada('Escreva o nome do fornecedor.');
      const igual = lojas().find((l) => simples(l.nome) === simples(fnome));
      fid = igual?.fid || banco.novoId();
      if (!igual) novaLojaDados = { fid, nome: fnome, tel: f.elements.ftel.value.trim() };
    }
    const tam = precisaNumero(f, 'tam', 'peso'); if (tam == null) return;
    const preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return;
    const antigo = itens().find((x) => simples(x.nome) === simples(nome));
    const un = antigo?.un || f.elements.un.value;
    if (!un) return torrada('Marque: quilo, litro ou unidade.');
    const i = { iid: antigo?.iid || banco.novoId(), nome, un };
    // Avisa na hora onde esse item está mais barato.
    const outros = cotar(app.E, i.iid, tam).filter((c) => c.fid !== fid).map((c) => ({ fid: c.fid, r: c.preco / c.tam })).sort((a, b) => a.r - b.r)[0];
    const aviso = !outros ? 'Preço anotado' : preco / tam <= outros.r ? `Agora o mais barato é ${novaLojaDados?.nome || app.E.lojas.get(fid).nome}` : `Mais barato continua: ${app.E.lojas.get(outros.fid).nome}`;
    if (await lancarVarios([...(novaLojaDados ? [{ tipo: 'loja', dados: novaLojaDados }] : []), { tipo: 'item', dados: i }, { tipo: 'preco', dados: { iid: i.iid, fid, tam, preco } }], aviso)) app.concluir();
  },
  async loja(f, { id }) {
    const nome = f.elements.nome.value.trim(), tel = f.elements.tel.value.trim();
    if (!nome) return;
    if (tel.replace(/\D/g, '').length < 10) return torrada('Coloque o DDD no WhatsApp.');
    if (lojas().some((l) => l.fid !== id && simples(l.nome) === simples(nome))) return torrada('Já existe um fornecedor com esse nome.');
    if (await lancar('loja', { fid: id || banco.novoId(), nome, tel }, 'Fornecedor salvo')) app.concluir();
  },
};
