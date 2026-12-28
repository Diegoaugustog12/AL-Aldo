// Insumos, gastos fixos, carros e a receita de cada produto. O insumo é o mesmo item das Compras.
import { UNIDADES, quantia, reais } from './nucleo.js';
import * as banco from './banco.js';
import { precoInsumo, extras, custoViagem, PERIODOS_FIXO, porMes } from './receitaConta.js';
import { app, esc, fichas, grupo, campo, num, emTexto, folha, fechar, confirmar, lancar, precisaNumero, torrada, simples } from './comum.js';

const ONDE = { sitio: 'Sítio', loja: 'Loja' };
const insumos = (onde) => [...app.E.itens.values()].filter((i) => i.ativo !== false && !i.arquivado && (!onde || i.insumo === onde)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const lista = (chave) => Object.entries(app.E.config).filter(([k, v]) => k.startsWith(chave) && v).map(([k, v]) => ({ id: k.slice(chave.length), ...v }));
const real = (v) => reais(Math.round(v));
const valorDe = (v) => (v ? emTexto(v, 100, 2) : '');
const numeroDe = (v) => (v ? emTexto(v, 1000, 0) : '');
// Coalho se mede em ml e sal em g: guarda sempre em milésimos da unidade do item.
const MEDIDAS = { kg: { g: 1, kg: 1000 }, L: { ml: 1, L: 1000 }, un: { un: 1000 }, dz: { dz: 1000 } };
const lido = (un, q) => (un === 'kg' && q < 1000 ? `${q} g` : un === 'L' && q < 1000 ? `${q} ml` : quantia(q, un));
const linha = (a, nome, sub, valor, id) => `<button data-a="${a}" data-id="${esc(id)}"><span>${esc(nome)}${sub ? `<small>${sub}</small>` : ''}</span><span class="valor">${valor}</span></button>`;
const bloco = (titulo, linhas, vazio) => `<h2 class="titulo-grupo">${titulo}</h2>${linhas ? `<div class="lista">${linhas}</div>` : `<p class="apoio">${vazio}</p>`}`;
// Campo opcional: vazio vale zero; texto errado devolve null.
const opcional = (f, nome, tipo) => (f.elements[nome].value.trim() ? precisaNumero(f, nome, tipo, 0) : 0);

export const TELAS = {
  insumos({ id = 'loja' }) {
    const itens = insumos(id).map((i) => { const p = precoInsumo(app.E, i.iid); return linha('insumo', i.nome, '', p == null ? 'sem preço' : `${real(p * 1000)} / ${i.un}`, `${id}:${i.iid}`); }).join('');
    const fixos = lista('fixo:').map((x) => linha('fixo', x.nome, x.cada && x.cada !== 'mes' ? `${real(porMes(x))} por mês` : '', `${real(x.valor)} · ${PERIODOS_FIXO[x.cada || 'mes'][0].toLowerCase()}`, x.id)).join('');
    const carros = lista('carro:').map((c) => linha('carro', c.nome, `${numeroDe(c.kml)} km por litro`, `${real(c.combustivel)} / L`, c.id)).join('');
    return { titulo: `Insumos ${id === 'sitio' ? 'do sítio' : 'da loja'}`, corpo: `
      <button class="botao" data-a="insumo" data-id="${id}:">Novo insumo</button>
      ${bloco('Insumos', itens, id === 'sitio' ? 'Ex.: ração, milho, vacina, ferramenta.' : 'Ex.: coalho, sal, saco a vácuo, etiqueta.')}
      ${id === 'sitio' ? `${bloco('Gastos fixos', fixos, 'Ex.: seu salário, funcionário, contador, energia.')}<button class="botao claro" data-a="fixo" data-id="">Novo gasto fixo</button>` : ''}
      ${bloco('Carros', carros, 'Para calcular a viagem de buscar ou entregar.')}<button class="botao claro" data-a="carro" data-id="">Novo carro</button>` };
  },

  receita({ id }) {
    const p = app.E.produtos.get(id), r = app.E.config[`receita:${id}`] || {}, x = extras(app.E, id);
    const feito = p.cat === 'queijo' || p.cat === 'derivado';
    const usa = x.usa.map((u, n) => { const i = app.E.itens.get(u.iid); return linha('tirarUso', i?.nome || '?', `${lido(i?.un, u.qtd)} a cada ${numeroDe(u.cada)} ${u.base === 'leite' ? 'L de leite' : p.un} · toque para tirar`, u.custo == null ? 'sem preço' : real(u.custo), `${id}:${n}`); }).join('');
    return { titulo: `Receita: ${esc(p.nome)}`, corpo: `
      <div class="carta"><span class="grande">${real(x.total)}</span><span class="apoio">em cada ${p.un}, fora ${feito ? 'o leite' : 'o preço pago nele'}</span></div>
      ${bloco('O que vai', usa, 'Nada ainda.')}<button class="botao" data-a="usar" data-id="${id}">Adicionar insumo</button>
      <form data-f="receita">${feito ? campo('Litros de leite em cada um (se souber)', 'litros', `inputmode="decimal" value="${r.litros ? emTexto(Math.round(r.litros * 1000), 1000, 0) : ''}"`) : ''}
      ${campo('Outros gastos em cada um (R$)', 'outros', `${num} value="${valorDe(r.insumos)}"`)}
      <h2 class="titulo-grupo">Buscar ou entregar (se quiser)</h2>
      ${campo('Valor já fechado da viagem (R$)', 'valor', `${num} value="${valorDe(r.viagem?.valor)}"`, 'Se não souber, preencha abaixo.')}
      ${lista('carro:').length ? grupo('Carro', fichas('carro', Object.fromEntries(lista('carro:').map((c) => [c.id, c.nome])), r.viagem?.carro || '')) : ''}
      <button type="button" class="link" data-a="carro" data-id="">+ Novo carro</button>
      ${campo('Km ida e volta', 'km', `inputmode="decimal" value="${numeroDe(r.viagem?.km)}"`)}
      ${campo('Dia de serviço (R$)', 'dia', `${num} value="${valorDe(r.viagem?.dia)}"`)}
      ${campo('Frete ou pedágio (R$)', 'pedagio', `${num} value="${valorDe(r.viagem?.pedagio)}"`)}
      ${campo('Quantos vêm ou vão por viagem', 'rende', `inputmode="decimal" value="${numeroDe(r.rende)}"`)}
      <button class="botao">Salvar receita</button></form>` };
  },
};

const salvarReceita = (id, mudanca, aviso) => lancar('config', { [`receita:${id}`]: { ...app.E.config[`receita:${id}`], ...mudanca } }, aviso);
// Gravar/apagar os cadastros simples (gasto fixo e carro).
function ficha(chave, id, titulo, corpo, ler) {
  folha(`<h2>${titulo}</h2>${corpo}<button class="botao">Salvar</button>${id ? '<button type="button" class="link perigo" id="tirar">Excluir</button>' : ''}`, async (f) => {
    const d = ler(f); if (!d) return;
    fechar(); await lancar('config', { [`${chave}:${id || banco.novoId()}`]: d }, 'Salvo');
    app.desenhar();
  });
  const tirar = document.querySelector('#tirar');
  if (tirar) tirar.onclick = () => { fechar(); confirmar('Excluir?', 'Sai da conta.', 'Excluir', () => lancar('config', { [`${chave}:${id}`]: null }, 'Excluído')); };
}

export const ACOES = {
  insumo(b) {
    const [onde, iid] = b.dataset.id.split(':'), i = app.E.itens.get(iid);
    folha(`<h2>${i ? esc(i.nome) : `Novo insumo (${ONDE[onde]})`}</h2>${campo('Nome', 'nome', `required maxlength="40" value="${esc(i?.nome || '')}"`)}
      ${grupo('Medido em', fichas('un', UNIDADES, i?.un || 'kg'))}
      ${campo('Paguei (R$)', 'preco', `${num} value="${valorDe(i?.custoPreco)}"`)}
      ${campo('Por quanto veio (kg, litros ou unidades)', 'tam', `inputmode="decimal" value="${numeroDe(i?.custoTam)}"`, 'Ex.: R$ 30 por 1 litro de coalho.')}
      <button class="botao">Salvar</button>${i && banco.pode('arquivar') ? '<button type="button" class="link perigo" id="tirar">Arquivar</button>' : ''}`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      if (!i && insumos().some((x) => simples(x.nome) === simples(nome) && x.insumo)) return torrada('Já existe um insumo com esse nome.');
      const custoPreco = opcional(f, 'preco', 'dinheiro'), custoTam = opcional(f, 'tam', 'peso');
      if (custoPreco == null || custoTam == null) return;
      // Item já anotado nas Compras com o mesmo nome vira o insumo, sem duplicar.
      const antigo = i || insumos().find((x) => simples(x.nome) === simples(nome));
      fechar(); await lancar('item', { iid: antigo?.iid || banco.novoId(), nome, un: f.elements.un.value, insumo: onde, custoPreco, custoTam }, 'Insumo salvo');
    });
    const tirar = document.querySelector('#tirar');
    if (tirar) tirar.onclick = () => { fechar(); lancar('item', { iid, arquivado: true, quer: 0 }, 'Arquivado'); };
  },
  fixo(b) {
    const id = b.dataset.id, x = app.E.config[`fixo:${id}`];
    ficha('fixo', id, 'Gasto fixo', `${campo('O que é', 'nome', `required maxlength="30" value="${esc(x?.nome || '')}" placeholder="Ex.: meu salário, contador"`)}${campo('Quanto (R$)', 'valor', `${num} required value="${valorDe(x?.valor)}"`, 'Não lance de novo em Gastei.')}${grupo('A cada', fichas('cada', Object.fromEntries(Object.entries(PERIODOS_FIXO).map(([k, [n]]) => [k, n])), x?.cada || 'mes'))}`, (f) => {
      const nome = f.elements.nome.value.trim(), valor = precisaNumero(f, 'valor', 'dinheiro', 0);
      return nome && valor != null ? { nome, valor, cada: f.querySelector('[name=cada]:checked')?.value || 'mes' } : null;
    });
  },
  carro(b) {
    const id = b.dataset.id, c = app.E.config[`carro:${id}`];
    ficha('carro', id, 'Carro', `${campo('Nome', 'nome', `required maxlength="30" value="${esc(c?.nome || '')}" placeholder="Ex.: Strada"`)}${campo('Faz quantos km por litro', 'kml', `inputmode="decimal" required value="${numeroDe(c?.kml)}"`)}${campo('Preço do litro (R$)', 'combustivel', `${num} required value="${valorDe(c?.combustivel)}"`)}`, (f) => {
      const nome = f.elements.nome.value.trim(), kml = precisaNumero(f, 'kml', 'peso'), combustivel = precisaNumero(f, 'combustivel', 'dinheiro', 0);
      return nome && kml != null && combustivel != null ? { nome, kml, combustivel } : null;
    });
  },
  usar(b) {
    const id = b.dataset.id, p = app.E.produtos.get(id), todos = insumos().filter((i) => i.insumo);
    if (!todos.length) return app.ir('insumos', 'loja');
    const feito = p.cat === 'queijo' || p.cat === 'derivado';
    folha(`<h2>O que vai no ${esc(p.nome)}</h2>${grupo('Insumo', fichas('iid', Object.fromEntries(todos.map((i) => [i.iid, `${i.nome} (${Object.keys(MEDIDAS[i.un]).join(' ou ')})`])), todos[0].iid))}
      ${campo('Quanto', 'qtd', 'inputmode="decimal" required')}${grupo('Medida', fichas('medida', { g: 'g', kg: 'kg', ml: 'ml', L: 'litro', un: 'unidade' }, ''))}
      ${campo('A cada quantos', 'cada', 'inputmode="decimal" required value="1"')}${grupo('De quê', fichas('base', { un: `${p.un} pronto`, ...(feito && { leite: 'litro de leite' }) }, 'un'))}
      <button class="botao">Adicionar</button><button type="button" class="link" data-a="insumo" data-id="loja:">+ Novo insumo</button>`, async (f) => {
      const i = app.E.itens.get(f.querySelector('[name=iid]:checked').value), medidas = MEDIDAS[i.un];
      const marcada = f.querySelector('[name=medida]:checked')?.value, vale = medidas[marcada || Object.keys(medidas)[0]];
      if (!vale) return torrada(`${i.nome} é medido em ${Object.keys(medidas).join(' ou ')}.`);
      const q = precisaNumero(f, 'qtd', 'peso'), cada = precisaNumero(f, 'cada', 'peso'); if (q == null || cada == null) return;
      const base = f.elements.base.value;
      if (base === 'leite' && !app.E.config[`receita:${id}`]?.litros) torrada('Informe também os litros de leite em cada um.');
      fechar(); await salvarReceita(id, { usa: [...(app.E.config[`receita:${id}`]?.usa || []), { iid: i.iid, qtd: Math.round((q * vale) / 1000), cada, base }] }, 'Adicionado');
      app.desenhar(); // tela com formulário não se redesenha sozinha
    });
  },
  tirarUso(b) {
    const [id, n] = b.dataset.id.split(':');
    confirmar('Tirar da receita?', 'Sai da conta deste produto.', 'Tirar', async () => {
      await salvarReceita(id, { usa: app.E.config[`receita:${id}`].usa.filter((_, k) => k !== Number(n)) }, 'Tirado');
      app.desenhar();
    });
  },
};

export const FORMULARIOS = {
  async receita(f) {
    const id = app.aquiId(), mudanca = {};
    const insumosUn = opcional(f, 'outros', 'dinheiro'), rende = opcional(f, 'rende', 'peso');
    const viagem = { valor: opcional(f, 'valor', 'dinheiro'), km: opcional(f, 'km', 'peso'), dia: opcional(f, 'dia', 'dinheiro'), pedagio: opcional(f, 'pedagio', 'dinheiro'), carro: f.querySelector('[name=carro]:checked')?.value || '' };
    if ([insumosUn, rende, ...Object.values(viagem)].includes(null)) return;
    viagem.km /= 1000;
    if (custoViagem(app.E.config, { ...viagem, km: viagem.km * 1000 }) > 0 && !rende) return torrada('Informe quantos vêm ou vão por viagem.');
    if (f.elements.litros?.value.trim()) { const l = precisaNumero(f, 'litros', 'peso'); if (l == null) return; mudanca.litros = l / 1000; }
    if (await salvarReceita(id, { ...mudanca, insumos: insumosUn, rende, viagem: { ...viagem, km: viagem.km * 1000 } }, 'Receita salva')) app.concluir();
  },
};
