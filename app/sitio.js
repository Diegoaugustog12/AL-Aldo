// Área do sítio: lembretes, animais e vacinas. O app não sugere dose.
import * as saude from './vacinas.js';
import { tipoDe } from './vacinas.js';
import { opcoes, criarCategoria, lista as listaLivre, criarNaLista } from './cadastro.js';
import { parte, campoOrigem, campoDetalhes, lerFicha, dadosDoAnimal } from './ficha.js';
import { campoRemedio } from './biblioteca.js';
import { gruposDe, nomesDeGrupo } from './grupos.js';
import { arquivados } from './segurar.js';
import { FASES, controles, daLeite, vacas } from './rebanho.js';
import { diaLocal, somarDias, diasAte, quantia, GESTACAO, UNIDADES } from './nucleo.js';
import * as banco from './banco.js';
import { app, $, esc, dataBr, prazo, icone, fichas, grupo, campo, num, vazio, busca, filtros, achavel, nada, folha, fechar, torrada, confirmar, lancar, lancarVarios, precisaNumero, dinheiro, compartilhar, reduzirFoto, fotoOk, campoFoto, fotoEscolhida, categoria, simples, escolha } from './comum.js';

export const ESPECIES = { bovino: 'Vaca e boi', porco: 'Porco', galinha: 'Galinha', pato: 'Pato', ganso: 'Ganso', cavalo: 'Cavalo', outro: 'Outro' };
const CHOCO = { galinha: 21, pato: 28, ganso: 30 }; // dias, aproximado
const nomeEspecie = (e) => app.E.categorias.get(`bicho:${e}`)?.nome || ESPECIES[e] || e || '';
const chave = (e) => simples(e || '').replace(/\s+/g, '-');
const especies = () => opcoes('bicho');
export const animais = () => [...app.E.animais.values()].filter((a) => a.ativo !== false && !a.arquivado && (a.lote || (a.qtd > 0 && !a.saiu))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
let abaAberta = {};
const nomes = (aids) => aids.map((i) => app.E.animais.get(i)?.nome || 'animal').join(', ');
export const lembretesAbertos = () => [...app.E.lembretes.values()].filter((l) => !l.feito && !(l.aids?.length && l.aids.every((x) => app.E.animais.get(x)?.ativo === false))).sort((a, b) => a.data.localeCompare(b.data));
export const carencias = () => app.E.tratamentos.filter((t) => !app.E.anulados.has(t.id) && t.carencia && diasAte(t.carencia) >= 0 && !t.aids.every((x) => app.E.animais.get(x)?.ativo === false));

// O que não pode usar depende do bicho que tomou o remédio.
const AVES = ['galinha', 'pato', 'ganso'];
const da = (especie) => AVES.includes(especie) ? ['ovo', 'carne'] : ['porco', 'cavalo'].includes(especie) ? ['carne'] : ['leite', 'carne'];
const NOMES = { leite: 'o leite', ovo: 'os ovos', carne: 'a carne' };
const presoEm = (t) => [...new Set(t.aids.flatMap((i) => da(app.E.animais.get(i)?.especie)))];
export const naoUsar = (t) => `Não usar ${presoEm(t).map((c) => NOMES[c]).join(' nem ')}`;
const carenciasDe = (coisa) => carencias().filter((t) => presoEm(t).includes(coisa));
export const avisoCarencia = (coisa) => {
  const l = carenciasDe(coisa);
  return l.length ? `<p class="erro-caixa carta"><b>Não usar ${NOMES[coisa]}.</b> ${l.map((t) => `${esc(nomes(t.aids))}: até ${dataBr(t.carencia)}`).join(' · ')}</p>` : '';
};
export const abas = (atual, lista) => `<div class="abas">${Object.entries(lista).map(([k, t]) => `<button data-a="trocar" data-tela="${k}" class="${k === atual ? 'ativo' : ''}">${t}</button>`).join('')}</div>`;

const naListaDeCompras = (nome) => [...app.E.itens.values()].some((i) => i.quer > 0 && i.ativo !== false && simples(i.nome) === simples(nome));
export function cartaLembrete(l) {
  const n = diasAte(l.data);
  return `<div class="carta ${n <= 0 ? 'urgente' : n <= 3 ? 'aviso' : ''}"><div class="linha"><b>${esc(l.texto)}</b><span>${prazo(l.data)}</span></div>
    <span class="apoio">${dataBr(l.data)}${l.hora ? ` às ${l.hora}` : ''}${l.cada ? ` · de ${l.cada} em ${l.cada} horas` : ''}${l.nota ? ` · ${esc(l.nota)}` : ''}${l.aids?.length ? ` · ${esc(nomes(l.aids))}` : ''}</span>
    <div class="tres"><button class="botao" data-a="${l.parto ? 'ir' : 'feito'}" data-tela="animal" data-id="${l.parto ? l.aids[0] : l.rid}">${l.parto ? 'Abrir' : 'Feito'}</button><button class="botao claro" data-a="adiar" data-id="${l.rid}">Adiar</button>
    ${l.remedio ? (naListaDeCompras(l.remedio) ? '<button class="botao claro" data-a="ir" data-tela="lista">Na lista ›</button>' : `<button class="botao claro" data-a="comprarRemedio" data-id="${l.rid}">Comprar</button>`) : `<button class="botao claro" data-a="apagarLembrete" data-id="${l.rid}">Apagar</button>`}</div>
    ${l.remedio ? `<button class="link perigo" data-a="apagarLembrete" data-id="${l.rid}">Apagar aviso</button>` : ''}</div>`;
}

const leiteiro = () => [...app.E.produtos.values()].filter((p) => p.ativo !== false && p.origem === 'sitio');
const daCategoria = (c) => leiteiro().filter((p) => categoria(p) === c);
/** Tipos à escolha no cadastro; o do animal em edição continua lá mesmo se foi excluído. */
const tiposPara = (a) => {
  const l = Object.entries(especies()).filter(([k]) => k !== 'outro' || a.especie === 'outro');
  return a.especie && !l.some(([k]) => k === a.especie) ? [...l, [a.especie, nomeEspecie(a.especie)]] : l;
};

const agora = () => `${diaLocal()}T${new Date().toTimeString().slice(0, 5)}`;
export function anotadoHoje() {
  const hoje = diaLocal(), lista = app.E.producoes.filter((x) => !app.E.anulados.has(x.id) && diaLocal(new Date(x.quando)) === hoje
    && ['leite', 'ovo', 'horta'].includes(categoria(app.E.produtos.get(x.pid) || {}))).reverse();
  return lista.length ? `<h2 class="titulo-grupo">Anotado hoje</h2><div class="lista">${lista.map((x) => { const p = app.E.produtos.get(x.pid); return `<button data-a="ver" data-id="${x.id}"><span>${esc(p?.nome || 'Produto')}<small>${x.dia && !x.hora ? '' : `${(x.turno ? x.turno === 'manha' : new Date(x.quando).getHours() < 12) ? 'Manhã' : 'Tarde'} · ${new Date(x.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${x.vacas?.length ? ` · ${x.vacas.length} ${x.vacas.length > 1 ? 'vacas' : 'vaca'}` : ''}`}</small></span><span class="valor">${quantia(x.qtd, p?.un || '')}</span></button>`; }).join('')}</div>` : '';
}

const PRODUCOES = { leite: { titulo: 'Tirei leite', falta: 'Cadastre o produto Leite (categoria Leite, do nosso sítio).' },
  ovo: { titulo: 'Colhi ovos', falta: 'Cadastre o produto Ovos (categoria Ovos, do nosso sítio).' },
  horta: { titulo: 'Colhi na horta', falta: 'O que você colheu? Cadastre a primeira planta.' },
  queijo: { titulo: 'Fiz queijo', falta: 'Cadastre o queijo (categoria Queijos, do nosso sítio).' } };

export const TELAS = {
  producao() {
    const hoje = diaLocal(), semana = somarDias(hoje, -6);
    const soma = new Map();
    for (const x of app.E.producoes) {
      const d = diaLocal(new Date(x.quando));
      if (d < semana) continue;
      const t = soma.get(x.pid) || { hoje: 0, semana: 0 };
      t.semana += x.qtd; if (d === hoje) t.hoje += x.qtd; soma.set(x.pid, t);
    }
    return { titulo: 'Produção', corpo: `
      ${soma.size ? `<div class="carta"><div class="linha apoio"><span>Produção</span><span>Hoje · 7 dias</span></div>${[...soma].map(([pid, t]) => { const p = app.E.produtos.get(pid);
        return p ? `<button class="linha ligacao" data-a="ir" data-tela="verProduto" data-id="${pid}"><span>${esc(p.nome)}<small>ver o caminho até a venda</small></span><b>${quantia(t.hoje, p.un)} · ${quantia(t.semana, p.un)}</b></button>` : ''; }).join('')}</div>` : '<p class="apoio">O que você anotar aqui entra sozinho no estoque da loja.</p>'}` };
  },

  lembretes() {
    const lista = lembretesAbertos(), presos = carencias();
    const devendo = animais().map((a) => [a, saude.paraDar(a)]).filter(([, l]) => l.length);
    return { titulo: 'Vacinas e avisos', corpo: `
      ${presos.map((t) => `<div class="carta urgente"><b>${naoUsar(t)} até ${dataBr(t.carencia)}</b><span>${esc(nomes(t.aids))} · ${esc(t.remedio)}</span></div>`).join('')}
      ${devendo.length ? `<h2 class="titulo-grupo">Vacinas para dar</h2><div class="lista">${devendo.map(([a, l]) => `<button data-a="ir" data-tela="animal" data-id="${a.aid}"><span>${esc(a.nome)}<small>${esc(l.map((x) => x.nome).join(', '))}</small></span></button>`).join('')}</div>` : ''}
      ${lista.length ? lista.map(cartaLembrete).join('') : '<p class="apoio">Nenhum lembrete. Eles aparecem quando você marca para repetir uma vacina.</p>'}
      <button class="botao" data-a="ir" data-tela="vacina">Dei vacina ou remédio</button>
      <button class="botao claro" data-a="ir" data-tela="novaTarefa">Nova tarefa</button>
      <button class="botao claro" data-a="ir" data-tela="vacinas">Histórico de vacinas</button>` };
  },

  animais() {
    const lista = animais();
    const corpo = lista.length ? `${busca('animais', 'Procurar animal')}${filtros('animais', { '': 'Todos', ...Object.fromEntries(Object.entries(especies()).filter(([k]) => animais().some((a) => a.especie === k)).map(([k, n]) => [chave(k), n])) })}
      <div class="lista">${lista.map((a) => `<button data-a="ir" data-tela="animal" data-id="${a.aid}" data-segurar="animal:${a.aid}" ${achavel('animais', `${a.nome} ${a.brinco || ''} ${gruposDe(a).join(' ')}`, chave(a.especie))}>
        <span>${esc(a.nome)}<small>${esc(saude.fasesDaVida(a) || nomeEspecie(a.especie))}${saude.idade(a) ? ` · ${saude.idade(a)}` : ''}${saude.paraDar(a).length ? ' · <b class="negativo">vacina a dar</b>' : ''}${a.lote ? ' · vários' : ''}${gruposDe(a).length ? ` · ${esc(gruposDe(a).join(', '))}` : ''}</small></span><span class="valor">${a.lote ? a.qtd : ''}</span></button>`).join('')}</div>${nada('animais')}`
      : '<p class="apoio">Cadastre um por um. Aves podem ir juntas.</p>';
    return { titulo: 'Animais', corpo: `<button class="botao" data-a="ir" data-tela="novoAnimal">Cadastrar animal</button><button class="botao claro" data-a="ir" data-tela="grupos">Grupos (leite, pasto, curral)</button>${corpo}${arquivados('animal', [...app.E.animais.values()].filter((a) => a.arquivado && a.ativo !== false))}` };
  },

  animal({ id }) {
    const a = app.E.animais.get(id);
    const abas = [['resumo', 'Resumo'], ['saude', 'Saúde'], ...(a.lote ? [] : [['familia', 'Família']])];
    const aba = abaAberta.id === id ? abaAberta.aba : 'resumo';
    const hist = app.E.tratamentos.filter((t) => t.aids.includes(id) && !app.E.anulados.has(t.id)).reverse();
    const preso = carencias().filter((t) => t.aids.includes(id));
    return { titulo: esc(a.nome), corpo: `
      ${fotoOk(a.foto) ? `<img class="retrato" src="${a.foto}" alt="">` : ''}
      <div class="carta"><span class="apoio">${saude.fasesDaVida(a) ? `${saude.fasesDaVida(a)} · ` : ''}${saude.idade(a) ? `${saude.idade(a)} · ` : ''}${esc(nomeEspecie(a.especie))}${gruposDe(a).length ? ` · ${esc(gruposDe(a).join(', '))}` : ''}${a.sexo && !a.lote ? ` · ${a.sexo === 'f' ? 'fêmea' : 'macho'}` : ''}</span>
        <span class="grande">${a.lote ? `${a.qtd} ${a.qtd === 1 ? 'cabeça' : 'cabeças'}` : a.saiu ? ({ morreu: 'Morreu', abateu: 'Virou carne' }[a.saiu] || 'Vendido') : 'No sítio'}</span>${a.obs ? `<p>${esc(a.obs)}</p>` : ''}</div>
      ${preso.map((t) => `<div class="carta urgente"><b>${naoUsar(t)} até ${dataBr(t.carencia)}</b></div>`).join('')}
      <div class="abas">${abas.map(([k, n]) => `<button data-a="abaAnimal" data-id="${id}" data-aba="${k}" aria-pressed="${k === aba}">${n}</button>`).join('')}</div>
      ${aba === 'familia' ? saude.secaoFamilia(a) : aba === 'saude' ? `${saude.secaoVacinas(a)}
      ${a.saiu ? '' : `<button class="botao claro" data-a="ir" data-tela="vacina" data-id="${id}">Dei vacina ou remédio</button>`}
      ${hist.length ? `<h2>O que já tomou</h2><div class="lista">${hist.map((t) => `<button data-a="ver" data-id="${t.id}"><span>${esc(t.remedio)}<small>${saude.quandoDei(t)}</small></span></button>`).join('')}</div>` : ''}` : `
      ${dadosDoAnimal(a)}
      ${daLeite(a) && !saude.filhote(a) ? `<div class="carta"><div class="linha"><b>${FASES[a.fase || '']}</b>${a.prenhe?.secar && a.fase !== 'seca' ? `<span>Secar até ${dataBr(a.prenhe.secar)}</span>` : ''}</div><div class="chaves">${controles(a)}</div></div>` : ''}
      ${a.prenhe ? `<div class="carta aviso"><b>Prenhe. Parto perto de ${dataBr(a.prenhe.previsto)}</b><span class="apoio">${prazo(a.prenhe.previsto)} · data aproximada</span>
        <div class="duas"><button class="botao" data-a="pariu" data-id="${id}">Pariu</button><button class="botao claro" data-a="naoPegou" data-id="${id}">Não pegou</button></div></div>` : ''}
      ${a.saiu ? '' : `<button class="botao claro" data-a="avisoAnimal" data-id="${id}">Anotar aviso ou observação</button>`}
      ${lembretesAbertos().filter((l) => l.aids?.includes(id)).map(cartaLembrete).join('')}${app.E.config.leitePorVaca ? leiteDaVaca(id) : ''}
      ${!a.lote && !a.saiu && !a.prenhe && a.sexo === 'f' && GESTACAO[a.especie] && !saude.filhote(a) ? `<button class="botao claro" data-a="cobriu" data-id="${id}">Cobriu ou inseminou</button>` : ''}
      ${!a.saiu && a.sexo !== 'm' && CHOCO[a.especie] ? `<button class="botao claro" data-a="chocar" data-id="${id}">Pôs para chocar</button>` : ''}
      ${a.saiu ? '' : `<div class="duas">${a.lote ? `<button class="botao claro" data-a="movAnimal" data-id="${id}" data-motivo="nasceu">Nasceu</button><button class="botao claro" data-a="movAnimal" data-id="${id}" data-motivo="comprou">Comprei</button>` : ''}
        <button class="botao claro" data-a="venderAnimal" data-id="${id}">Vender</button><button class="botao claro" data-a="movAnimal" data-id="${id}" data-motivo="morreu">Morreu</button></div><button class="botao claro" data-a="virouCarne" data-id="${id}">Virou carne (vai pro estoque)</button>`}
      <button class="botao claro" data-a="ir" data-tela="novoAnimal" data-id="${id}">Mudar dados</button>
      <button class="link perigo" data-a="excluirAnimal" data-id="${id}">Excluir o cadastro</button>`}` };
  },

  novoAnimal({ id }) {
    const cria = (!id && app.cria) || {};
    const a = app.E.animais.get(id) || { especie: 'bovino', lote: false, sexo: 'f', ...cria };
    if (!id) app.cria = null;
    return { titulo: id ? 'Mudar dados' : 'Novo animal', formulario: true, corpo: `<form data-f="animal" data-lote="${a.lote ? 1 : ''}">
      <h3 class="secao">Básico</h3>
      ${escolha('Bicho', fichas('especie', [...tiposPara(a), ['novo', '+ Adicionar']], tiposPara(a).some(([k]) => k === a.especie) ? a.especie : tiposPara(a)[0]?.[0] || 'novo'))}
      <div data-so="especie" hidden>${campo('Que bicho é?', 'bicho', 'maxlength="30" placeholder="Ex.: Cabra, Coelho, Peru"')}</div>
      ${id ? '' : parte(a, 'ave', `${grupo('Anotar', fichas('lote', { um: 'Uma ave', grupo: 'Várias juntas' }, 'um'))}
      <div data-so="grupo" hidden>${campo('Quantas são', 'qtd', 'inputmode="numeric" placeholder="0"')}</div>`)}
      ${campo('Nome', 'nome', `maxlength="40" value="${esc(a.nome)}" placeholder="Ex.: Mimosa, Galinhas do terreiro"`)}
      ${parte(a, 'um', `${campo('Número do brinco', 'brinco', `maxlength="20" value="${esc(a.brinco)}"`)}
      ${grupo('Sexo', fichas('sexo', { f: 'Fêmea', m: 'Macho', '': 'Não marcar' }, a.sexo || ''))}`)}
      ${campo('Nascimento (data ou só o ano)', 'nasc', `placeholder="10/03/2025 ou 2025" value="${saude.escreverData(a.nasc, a.nascAno)}"`)}
      ${parte(a, 'leite', grupo('Leite', fichas('fase', FASES, a.fase || '')))}
      ${escolha('Grupos (se quiser)', `<div class="fichas">${nomesDeGrupo().map((g) => `<label><input type="checkbox" name="gbicho" value="${esc(g)}" ${gruposDe(a).includes(g) ? 'checked' : ''}><span>${esc(g)}</span></label>`).join('')}</div>${campo('Criar outro grupo', 'gbichoNovo', 'maxlength="30" placeholder="Ex.: Pasto 3"')}`)}
      <h3 class="secao">Origem e família</h3>
      ${campoOrigem(a)}
      ${parte(a, 'um', saude.campoPais(a))}
      ${id ? '' : `<div class="partes"><h3>Saúde e vacinas</h3><div id="previaVacinas">${saude.previaVacinas(a)}</div>
        <button type="button" class="botao claro" data-a="maisVacina">+ Adicionar vacina ou remédio</button></div>`}
      <details class="mais"><summary>Mais detalhes (raça, peso, foto…)</summary>
      ${campoDetalhes(a)}
      ${campo('Anotação', 'obs', `maxlength="120" value="${esc(a.obs)}"`)}
      ${campoFoto()}
      </details>
      <button class="botao">Salvar</button></form>` };
  },

  vacinas() {
    const lista = app.E.tratamentos.filter((t) => !app.E.anulados.has(t.id)).sort((a, b) => b.data.localeCompare(a.data));
    return { titulo: 'Vacinas e remédios', corpo: `<button class="botao" data-a="ir" data-tela="vacina">Dei vacina ou remédio</button>
      ${lista.length ? `${busca('vacinas', 'Procurar remédio ou animal')}<div class="lista">${lista.map((t) => `<button data-a="ver" data-id="${t.id}" ${achavel('vacinas', `${t.remedio} ${nomes(t.aids)}`)}>
        <span>${esc(t.remedio)}<small>${saude.quandoDei(t)} · ${esc(nomes(t.aids))}</small></span></button>`).join('')}</div>${nada('vacinas')}` : '<p class="apoio">Nada anotado ainda.</p>'}` };
  },

  vacina({ id }) {
    const lista = animais();
    if (!lista.length) return { titulo: 'Vacina ou remédio', corpo: vazio('pata', 'Cadastre o animal ou o grupo primeiro.', 'Cadastrar', 'novoAnimal') };
    return { titulo: 'Vacina ou remédio', formulario: true, corpo: `<form data-f="vacina">
      ${campoRemedio('remedio', tipoDe(lista.find((a) => a.aid === id)?.especie || ''), '', 'required')}
      <fieldset><legend>Em quem (pode marcar vários)</legend>${busca('emquem', 'Procurar animal')}<div class="fichas">${lista.map((a) =>
        `<label ${achavel('emquem', a.nome)}><input type="checkbox" name="aid" value="${a.aid}" ${a.aid === id ? 'checked' : ''}><span>${esc(a.nome)}</span></label>`).join('')}</div></fieldset>
      <button type="button" class="link" data-a="ir" data-tela="novoAnimal">+ Novo animal</button>
      <label class="opcao"><input type="checkbox" data-abre="dia"> Foi outro dia</label>
      <div data-so="dia" hidden>${campo('Dia', 'data', `type="date" required value="${diaLocal()}" max="${diaLocal()}"`)}</div>
      ${grupo('Precisa repetir?', fichas('repetir', [['', 'Não'], ['15', '15 dias'], ['21', '21 dias'], ['30', '30 dias'], ['180', '6 meses'], ['365', '1 ano'], ['outra', 'Outra data']], ''))}
      <div data-so="outra" hidden>${campo('Repetir no dia', 'quando', 'type="date"')}</div>
      <label class="opcao"><input type="checkbox" data-abre="carencia"> A bula manda esperar (leite, ovo ou carne)</label>
      <div data-so="carencia" hidden>${campo('Não usar até', 'carencia', 'type="date"')}</div>
      <button class="botao">Salvar</button></form>` };
  },
};

app.calendario = (l) => calendario(l);

// Evento para o calendário do celular, que toca mesmo com o app fechado.
export async function calendario(l) {
  const d = l.data.replaceAll('-', ''), limpa = (t) => t.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  const regra = l.regra || (l.cada ? `FREQ=HOURLY;INTERVAL=${l.cada};COUNT=${l.vezes}` : '');
  // Um evento por horário: "a cada 3 dias, às 15h e às 18h" são duas repetições.
  const eventos = (l.horas?.length ? l.horas : [l.hora || '07:00']).flatMap((h, n) => ['BEGIN:VEVENT', `UID:${l.rid}-${n}@sitio`, `DTSTAMP:${d}T000000Z`,
    `DTSTART:${d}T${h.replace(':', '')}00`, 'DURATION:PT30M', ...(regra ? [`RRULE:${regra}`] : []), `SUMMARY:${limpa(l.texto)}`, ...(l.nota ? [`DESCRIPTION:${limpa(l.nota)}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${limpa(l.nota || 'Lembrete')}`, `TRIGGER:${l.antes ? '-' : ''}PT${l.antes || 0}M`, 'END:VALARM', 'END:VEVENT']);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sitio//PT', ...eventos, 'END:VCALENDAR'].join('\r\n');
  const arquivo = new File([ics], 'lembrete.ics', { type: 'text/calendar' });
  if (navigator.canShare?.({ files: [arquivo] })) { try { await navigator.share({ files: [arquivo] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const u = URL.createObjectURL(arquivo);
  Object.assign(document.createElement('a'), { href: u, download: 'lembrete.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}
export const perguntarCalendario = (l) => {
  if (app.previa) return;
  folha(`<h2>Avisar no celular?</h2><p>O app só mostra o lembrete quando está aberto. O calendário do celular toca mesmo com ele fechado.</p><button type="button" class="botao" id="porCalendario">Pôr no calendário</button>`);
  $('#porCalendario').onclick = () => { fechar(); calendario(l); };
};

const fimDaPrenhez = (aid, extra, texto) => {
  const a = app.E.animais.get(aid);
  return lancarVarios([{ tipo: 'animal', dados: { aid, prenhe: null, ...extra } }, { tipo: 'lembrete', dados: { rid: a.prenhe.rid, feito: true } }], texto);
};

const outroMomento = () => `<label class="opcao"><input type="checkbox" data-abre="quando"> Foi em outro momento</label>
  <div data-so="quando" hidden>${campo('Dia e hora', 'quando', `type="datetime-local" value="${agora()}" data-de="${agora()}" max="${diaLocal()}T23:59"`)}</div>`;

// Ordenha: manhã ou tarde, a hora e de quais vacas (as dos grupos de "Vacas de leite").
// Média do dia e aviso quando a última medida cai mais de 20% em relação às anteriores.
function leiteDaVaca(aid) {
  const l = app.E.producoes.filter((x) => x.porVaca?.[aid]).sort((a, b) => b.quando.localeCompare(a.quando)).slice(0, 6).map((x) => x.porVaca[aid]);
  if (!l.length) return '';
  const antes = l.slice(1), media = antes.reduce((s, n) => s + n, 0) / (antes.length || 1);
  return `<div class="carta"><div class="linha"><span>Última ordenha</span><b>${quantia(l[0], 'L')}</b></div>${antes.length ? `<div class="linha"><span>Média antes</span><b>${quantia(Math.round(media), 'L')}</b></div>${l[0] < media * 0.8 ? '<p class="negativo">A produção caiu. Vale olhar esta vaca.</p>' : ''}` : ''}</div>`;
}

function ordenha() {
  const turno = new Date().getHours() < 12 ? 'manha' : 'tarde', hora = agora().slice(11), todas = vacas();
  const bloco = (fase) => {
    const g = todas.filter((a) => (a.fase || '') === fase);
    const vai = (a, t) => (a.fase === 'leite' && a[t] !== false ? 1 : 0);
    return g.length ? `<small class="apoio">${FASES[fase]}</small><div class="fichas">${g.map((a) => `<label><input type="checkbox" name="vaca" value="${a.aid}" data-manha="${vai(a, 'manha')}" data-tarde="${vai(a, 'tarde')}" ${vai(a, turno) ? 'checked' : ''}><span>${esc(a.nome)}</span></label>`).join('')}</div>` : '';
  };
  // Construído e desligado: liga em Ajustes quando der para medir cada vaca.
  const porVaca = app.E.config.leitePorVaca ? `<details class="escolha"><summary><span>Litros de cada vaca</span><b></b></summary>${todas.filter((a) => a.fase === 'leite').map((a) => campo(esc(a.nome), `lv_${a.aid}`, 'inputmode="decimal" placeholder="0"')).join('')}</details>` : '';
  return `${porVaca}${grupo('Ordenha', fichas('turno', { manha: 'Manhã', tarde: 'Tarde' }, turno))}
    ${campo('Horário', 'hora', `type="time" value="${hora}" data-de="${hora}"`)}
    <div class="partes"><h3>Vacas desta ordenha</h3>${['leite', 'secando', ''].map(bloco).join('') || '<p class="apoio">Nenhuma vaca cadastrada.</p>'}
      <button type="button" class="link" data-a="ir" data-tela="${todas.length ? 'ordenha' : 'novoAnimal'}">${todas.length ? 'Mudar os grupos' : 'Cadastrar vaca'}</button></div>`;
}

export const ACOES = {
  ...saude.ACOES,
  abaAnimal(b) { abaAberta = { id: b.dataset.id, aba: b.dataset.aba }; app.desenhar(); },
  excluirAnimal(b) {
    const a = app.E.animais.get(b.dataset.id);
    confirmar(`Excluir “${a.nome}”?`, 'Use se não trabalham mais com ele. O histórico continua guardado.', 'Excluir', async () => {
      if (await lancar('animal', { aid: a.aid, ativo: false }, `${a.nome} excluído`)) { app.tirarDaCesta?.(a.aid); app.concluir(); }
    });
  },
  fazerQueijo() {
    const queijos = daCategoria('queijo'), leites = daCategoria('leite'), parceiros = listaLivre('parceiro');
    folha(`<h2>Fiz queijo</h2>${avisoCarencia('leite')}
      ${grupo('O leite veio de onde?', fichas('veio', { sitio: 'Do sítio', parceiro: 'De parceiro' }, 'sitio'))}
      <div data-so="parceiro" hidden>${parceiros.length ? grupo('Qual sítio ou fazenda?', fichas('parceiro', [...parceiros.map((x) => [x, x]), ['novo', '+ Adicionar']], parceiros[0])) : '<input type="hidden" name="parceiro" value="novo">'}
        <div data-so="parceiroNovo" ${parceiros.length ? 'hidden' : ''}>${campo('Nome do parceiro', 'parceiroNovo', 'maxlength="30"')}</div>
        ${campo('Quanto pagou no litro (R$)', 'precoLitro', num)}</div>
      ${leites.length > 1 ? `<div data-so="doSitio">${grupo('De qual leite', fichas('leite', Object.fromEntries(leites.map((p) => [p.pid, p.nome])), leites[0].pid))}</div>` : ''}
      ${campo('Litros de leite que usou (total)', 'uso', 'inputmode="decimal" placeholder="0"')}
      <h3>Quantos fez de cada queijo?</h3>
      ${queijos.map((p) => campo(`${esc(p.nome)} (${UNIDADES[p.un]})`, `q_${p.pid}`, 'inputmode="decimal" placeholder="0"')).join('') || '<p class="apoio">Cadastre o primeiro queijo.</p>'}
      <button type="button" class="botao claro" data-a="novaProducao" data-id="queijo">+ Outro queijo</button>
      ${outroMomento()}<button class="botao">Salvar</button>`, async (f) => {
      const feitos = [];
      for (const p of queijos) {
        if (!f.elements[`q_${p.pid}`].value.trim()) continue;
        const q = precisaNumero(f, `q_${p.pid}`, p.un === 'un' ? 'inteiro' : 'peso'); if (q == null) return;
        feitos.push({ pid: p.pid, qtd: q });
      }
      if (!feitos.length) return torrada('Escreva quantos queijos fez.');
      const usou = f.elements.uso.value.trim() ? precisaNumero(f, 'uso', 'peso') : 0; if (usou == null) return;
      // Leite de parceiro não sai do estoque do sítio: fica anotado de quem veio.
      if (f.elements.veio.value === 'parceiro') {
        let nome = f.elements.parceiro.value;
        if (nome === 'novo') { nome = f.elements.parceiroNovo.value.trim(); if (!nome) return torrada('Escreva o nome do parceiro.'); await criarNaLista('parceiro', nome); }
        for (const d of feitos) d.parceiro = nome;
        if (usou) feitos[0].leiteParceiro = usou;
        if (f.elements.precoLitro.value.trim()) { const v = precisaNumero(f, 'precoLitro', 'dinheiro'); if (v == null) return; feitos[0].precoLitro = v; }
      } else if (usou && leites.length) {
        const usoQtd = usou;
        const usoPid = f.elements.leite?.value || leites[0].pid, leite = app.E.produtos.get(usoPid);
        if (usoQtd > leite.estoque && !f.dataset.semLeite) { f.dataset.semLeite = 1; return torrada(`Só tem ${quantia(leite.estoque, leite.un)} de leite. Toque em Salvar de novo para anotar.`); }
        Object.assign(feitos[0], { usoQtd, usoPid }); // o leite do lote sai uma vez só
      }
      const quando = f.elements.quando, junto = banco.novoId();
      if (!quando.closest('[data-so]').hidden && quando.value && quando.value !== quando.dataset.de) { const [dia, hora] = quando.value.split('T'); for (const d of feitos) Object.assign(d, { dia, hora }); }
      fechar(); await lancarVarios(feitos.map((d) => ({ tipo: 'producao', dados: { ...d, junto } })), 'Queijos anotados');
    });
  },
  produzir(b) {
    const um = app.E.produtos.get(b.dataset.id);
    if (um ? categoria(um) === 'queijo' : b.dataset.id === 'queijo') return ACOES.fazerQueijo();
    if (b.dataset.id === 'horta' && !daCategoria('horta').length) return ACOES.novaProducao(b);
    const tipo = um ? 'outro' : b.dataset.id, lista = um ? [um] : daCategoria(tipo);
    const titulo = um ? `${um.colhe ? 'Colhi' : 'Fiz'} ${esc(um.nome)}` : PRODUCOES[tipo].titulo;
    if (!lista.length) return folha(`<h2>${PRODUCOES[tipo].titulo}</h2><p>${PRODUCOES[tipo].falta}</p><button type="button" class="botao" data-a="novoDaProducao">Cadastrar produto</button>`);
    const leites = tipo === 'queijo' || (um && !um.colhe) ? daCategoria('leite') : [];
    const p0 = lista[0], rotulo = tipo === 'ovo' ? 'Quantos ovos' : tipo === 'leite' ? 'Quantos litros' : `Quanto fez (${lista.length > 1 ? 'un ou kg' : p0.un})`;
    // O sítio não guarda estoque: o que se colhe vai para a loja, menos o que ficou em casa ou saiu para fora.
    const colheita = um ? Boolean(um.colhe) : ['leite', 'ovo', 'horta'].includes(tipo), compradores = colheita ? listaLivre('comprador') : [];
    // Tudo vai para a loja; só quem marcar outro destino vê o campo de quantidade.
    const marca = (v, n) => `<label class="opcao"><input type="checkbox" name="destino" value="${v}"> ${n}</label>`;
    const destino = !colheita ? '' : `<div class="partes"><h3>Separou alguma parte?</h3>
      ${marca('casa', 'Ficou em casa')}
      <div data-so="casa" hidden>${campo('Quanto ficou em casa', 'casa', 'inputmode="decimal" placeholder="0"')}</div>
      ${marca('fora', 'Foi para a cooperativa')}
      <div data-so="fora" hidden>${campo('Quanto foi para a cooperativa ou agropecuária', 'fora', 'inputmode="decimal" placeholder="0"')}
        ${compradores.length ? grupo('Qual?', fichas('comprador', [...compradores.map((x) => [x, x]), ['novo', '+ Adicionar']], compradores[0])) : '<input type="hidden" name="comprador" value="novo">'}
        <div data-so="compradorNovo" ${compradores.length ? 'hidden' : ''}>${campo('Nome da cooperativa (se vendeu)', 'compradorNovo', 'maxlength="30"')}</div>
        ${banco.pode('vender') || banco.pode('dinheiro') ? campo('Quanto vão pagar (R$, se quiser)', 'valor', num, 'Fica em "Receber fiado" até pagarem.') : ''}</div>
      <p class="linha total" data-loja="${tipo === 'ovo' ? 'ovos' : tipo === 'leite' ? 'L' : ''}" aria-live="polite"><span>Para a loja</span><b>tudo</b></p></div>`;
    folha(`<h2>${titulo}</h2>
      ${avisoCarencia(tipo === 'queijo' || tipo === 'outro' ? 'leite' : tipo)}
      ${lista.length > 1 ? grupo('Qual', fichas('pid', Object.fromEntries(lista.map((p) => [p.pid, p.nome])), p0.pid)) : `<input type="hidden" name="pid" value="${p0.pid}">`}
      ${campo(rotulo, 'qtd', 'inputmode="decimal" required placeholder="0"')}
      ${tipo === 'leite' ? ordenha() : ''}
      ${destino}
      ${leites.length > 1 ? grupo('De qual leite', fichas('leite', Object.fromEntries(leites.map((p) => [p.pid, p.nome])), leites[0].pid)) : ''}
      ${leites.length ? campo('Litros de leite que usou', 'uso', 'inputmode="decimal" placeholder="0"') : ''}
      ${tipo === 'leite' ? `<label class="opcao"><input type="checkbox" data-abre="data"> Foi outro dia</label><div data-so="data" hidden>${campo('Dia', 'data', `type="date" value="${diaLocal()}" max="${diaLocal()}"`)}</div>` : outroMomento()}<button class="botao">Salvar</button>${tipo === 'ovo' ? '<button type="button" class="botao claro" data-a="semOvo">Hoje não teve ovo</button>' : ''}${tipo === 'queijo' ? '<button type="button" class="botao claro" data-a="novaProducao" data-id="queijo">+ Outro tipo de queijo</button>' : ''}${tipo === 'horta' ? '<button type="button" class="botao claro" data-a="novaProducao" data-id="horta">+ Outra planta</button>' : ''}`, async (f) => {
      const p = app.E.produtos.get(f.elements.pid.value);
      let q = precisaNumero(f, 'qtd', tipo === 'ovo' || p.un === 'un' ? 'inteiro' : 'peso'); if (q == null) return;
      if (tipo === 'ovo' && p.un === 'dz') q /= 12; // sem arredondar: 12 ovos fecham 1 dúzia
      const d = { pid: p.pid, qtd: q };
      if (f.elements.uso?.value.trim()) {
        d.usoQtd = precisaNumero(f, 'uso', 'peso'); if (d.usoQtd == null) return;
        d.usoPid = f.elements.leite?.value || leites[0].pid;
      }
      const leite = d.usoPid && app.E.produtos.get(d.usoPid);
      if (leite && d.usoQtd > leite.estoque && !f.dataset.semLeite) { f.dataset.semLeite = 1; return torrada(`Só tem ${quantia(leite.estoque, leite.un)} de leite. Toque em Salvar de novo para anotar.`); }
      if (q > 1000000 && !f.dataset.conferido) { f.dataset.conferido = 1; return torrada(`${quantia(q, p.un)}? Confira. Se estiver certo, toque em Salvar de novo.`); }
      const quando = f.elements.quando;
      if (quando && !quando.closest('[data-so]').hidden && quando.value && quando.value !== quando.dataset.de) [d.dia, d.hora] = quando.value.split('T');
      if (tipo === 'leite') {
        const hora = f.elements.hora, outro = f.elements.data.closest('[data-so]').hidden ? '' : f.elements.data.value;
        if (outro || (hora.value && hora.value !== hora.dataset.de)) Object.assign(d, { dia: outro || diaLocal(), hora: hora.value || hora.dataset.de });
        d.turno = f.elements.turno.value;
        d.vacas = [...f.querySelectorAll('[name=vaca]:checked')].map((x) => x.value);
        const cada = [...f.querySelectorAll('[name^=lv_]')].map((x) => [x.name.slice(3), app.ler(x.value, 'peso')]).filter(([, n]) => n > 0);
        if (cada.length) d.porVaca = Object.fromEntries(cada);
      }
      if (!colheita) { fechar(); return void await lancar('producao', d, `Anotado: ${quantia(q, p.un)} de ${p.nome}`); }
      const parte = (nome) => {
        if (f.elements[nome]?.closest('[data-so]').hidden || !f.elements[nome]?.value.trim()) return 0; // desmarcado não conta
        const n = precisaNumero(f, nome, tipo === 'ovo' || p.un === 'un' ? 'inteiro' : 'peso');
        return n == null ? null : tipo === 'ovo' && p.un === 'dz' ? n / 12 : n;
      };
      const casa = parte('casa'), saiu = parte('fora'); if (casa == null || saiu == null) return;
      if (casa + saiu > q + 0.001) return torrada('Casa e cooperativa somam mais do que foi colhido.');
      const quandoFoiIsso = d.dia ? { dia: d.dia, hora: d.hora } : {};
      const varios = [{ tipo: 'producao', dados: d }];
      if (casa) varios.push({ tipo: 'ajuste', dados: { pid: p.pid, delta: -casa, motivo: 'casa', ...quandoFoiIsso } });
      if (saiu) {
        let comprador = f.elements.comprador.value;
        if (comprador === 'novo') comprador = f.elements.compradorNovo.value.trim();
        let valor = 0;
        if (f.elements.valor?.value.trim()) { valor = precisaNumero(f, 'valor', 'dinheiro'); if (valor == null) return; }
        if (valor && !comprador) return torrada('Escreva o nome de quem vai pagar.');
        if (comprador) await criarNaLista('comprador', comprador);
        if (valor) {
          let cid = [...app.E.clientes.values()].find((c) => simples(c.nome) === simples(comprador))?.cid;
          if (!cid) { cid = banco.novoId(); varios.push({ tipo: 'cliente', dados: { cid, nome: comprador } }); }
          varios.push({ tipo: 'venda', dados: { itens: [{ pid: p.pid, qtd: saiu, preco: Math.round((valor * 1000) / saiu) }], total: valor, forma: 'fiado', cid, ...quandoFoiIsso } });
        } else varios.push({ tipo: 'ajuste', dados: { pid: p.pid, delta: -saiu, motivo: 'entregue', comprador, ...quandoFoiIsso } });
      }
      const naLoja = Math.round((q - casa - saiu) * 1000) / 1000;
      if (varios.length > 1) { const junto = banco.novoId(); for (const v of varios) if (v.tipo !== 'cliente') v.dados = { ...v.dados, junto }; } // Cancelar um cancela todos.
      fechar(); await lancarVarios(varios, `Anotado: ${quantia(naLoja, p.un)} de ${p.nome} na loja`);
    });
  },
  async semOvo() {
    const pid = document.querySelector('#folha [name=pid]:checked, #folha [type=hidden][name=pid]').value;
    fechar(); await lancar('producao', { pid, qtd: 0 }, 'Anotado: nenhum ovo hoje');
  },
  chocar(b) {
    const a = app.E.animais.get(b.dataset.id);
    folha(`<h2>${esc(a.nome)}: começou a chocar quando?</h2>${campo('Dia', 'dia', `type="date" required value="${diaLocal()}" max="${diaLocal()}"`)}<button class="botao">Salvar</button>`, async (f) => {
      if (!f.elements.dia.value) return;
      const l = { rid: banco.novoId(), texto: `Pintinhos: ${a.nome}`, data: somarDias(f.elements.dia.value, CHOCO[a.especie]), aids: [a.aid] };
      fechar(); if (await lancar('lembrete', l, `Nascem perto de ${dataBr(l.data)}`)) perguntarCalendario(l);
    });
  },
  novaProducao(b) {
    const queijo = b.dataset.id === 'queijo', horta = b.dataset.id === 'horta', colhe = b.dataset.id === 'sitio';
    folha(`<h2>${queijo ? 'Novo tipo de queijo' : horta ? 'Nova planta da horta' : colhe ? 'O que mais o sítio dá?' : 'Nova produção'}</h2>
      ${campo(horta ? 'O que você planta' : colhe ? 'Nome' : 'O que você faz', 'nome', `required maxlength="40" placeholder="${queijo ? 'Ex.: Queijo meia cura' : horta ? 'Ex.: Alface' : colhe ? 'Ex.: Mel, banana, lenha' : 'Ex.: Manteiga'}"`)}
      ${queijo || horta || colhe ? '' : `<div class="fichas">${['Manteiga', 'Requeijão', 'Doce de leite', 'Iogurte', 'Linguiça', 'Mel'].map((x) => `<button type="button" data-a="ideia"><span>${x}</span></button>`).join('')}</div>`}
      ${grupo('Conta em', fichas('un', { un: 'unidade', kg: 'quilo', L: 'litro' }, queijo ? 'un' : 'kg'))}
      ${campo('Preço de venda (R$)', 'preco', num, 'Deixe vazio se é só para casa.')}<button class="botao">Criar</button>`, async (f) => {
      const nome = f.elements.nome.value.trim(); if (!nome) return;
      if ([...app.E.produtos.values()].some((p) => !p.apagado && simples(p.nome) === simples(nome))) return torrada('Já existe um produto com esse nome.');
      let preco = 0;
      if (f.elements.preco.value.trim()) { preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return; }
      fechar(); await lancar('produto', { pid: banco.novoId(), nome, preco, un: f.elements.un.value, origem: 'sitio', cat: queijo ? 'queijo' : horta ? 'horta' : colhe ? 'outro' : 'derivado', ativo: true, ...(colhe && { colhe: true }), ...(!queijo && !horta && !colhe && { faz: true }) }, `${nome} criado`);
      if (queijo) ACOES.fazerQueijo(); // volta para o lote, já com o queijo novo
      if (horta) ACOES.produzir(b);
    });
  },
  // Botões no lugar de <datalist>: no Android a barra de sugestões ficava presa na tela.
  ideia(b) { b.form.elements.nome.value = b.textContent; },
  novoDaProducao() { fechar(); app.ir('produto'); },
  cobriu(b) {
    const a = app.E.animais.get(b.dataset.id);
    folha(`<h2>${esc(a.nome)}: cobriu quando?</h2>${campo('Dia', 'dia', `type="date" required value="${diaLocal()}" max="${diaLocal()}"`)}<button class="botao">Salvar</button>`, async (f) => {
      const desde = f.elements.dia.value; if (!desde) return;
      const previsto = somarDias(desde, GESTACAO[a.especie]), rid = banco.novoId();
      const l = { rid, texto: `Parto de ${a.nome}`, data: previsto, aids: [a.aid], parto: true };
      fechar();
      // Vaca: secar uns 60 dias antes do parto (Embrapa).
      const secar = a.especie === 'bovino' ? somarDias(previsto, -60) : null, secarRid = secar ? banco.novoId() : null;
      const extra = secar ? [{ tipo: 'lembrete', dados: { rid: secarRid, texto: `Secar ${a.nome}`, data: secar, aids: [a.aid], secar: true } }] : [];
      if (await lancarVarios([{ tipo: 'animal', dados: { aid: a.aid, prenhe: { desde, previsto, rid, secar, secarRid } } }, { tipo: 'lembrete', dados: l }, ...extra], `Parto perto de ${dataBr(previsto)}`)) perguntarCalendario(l);
    });
  },
  async pariu(b) {
    const a = app.E.animais.get(b.dataset.id);
    await fimDaPrenhez(a.aid, { ultimoParto: diaLocal(), ...(daLeite(a) ? { fase: 'leite', manha: true, tarde: true } : {}) }, 'Parto anotado');
    confirmar('Cadastrar a cria agora?', 'Pode fazer depois em Animais.', 'Sim, cadastrar', () => { app.cria = { especie: a.especie, mae: a.aid, nasc: diaLocal() }; app.ir('novoAnimal'); });
  },
  async naoPegou(b) { await fimDaPrenhez(b.dataset.id, {}, 'Anotado'); },
  // Aviso de hora em hora: "Feito" passa para a próxima dose até o último dia.
  async feito(b) {
    const l = app.E.lembretes.get(b.dataset.id);
    if (l?.cada) {
      const prox = new Date(Math.max(Date.parse(`${l.data}T${l.hora}`), Date.now() - l.cada * 36e5) + l.cada * 36e5);
      const data = diaLocal(prox), hora = prox.toTimeString().slice(0, 5);
      if (data <= l.ate) return lancar('lembrete', { rid: l.rid, data, hora }, `Próximo: ${dataBr(data)} às ${hora}`);
    }
    await lancar('lembrete', { rid: b.dataset.id, feito: true }, 'Marcado como feito');
  },
  avisoAnimal(b) {
    const a = app.E.animais.get(b.dataset.id);
    folha(`<h2>Aviso: ${esc(a.nome)}</h2>
      ${escolha('O que é', fichas('avtipo', [...listaLivre('avtipo').map((x) => [x, x]), ['novo', '+ Adicionar']], 'Observação'))}
      <div data-so="avtipo" hidden>${campo('Nova categoria', 'avtipoNovo', 'maxlength="30"')}</div>
      ${campo('Escreva o motivo ou observação', 'nota', 'maxlength="120"')}
      <div class="duas">${campo('Dia', 'data', `type="date" required value="${diaLocal()}" min="${diaLocal()}"`)}${campo('Hora (se quiser)', 'hora', 'type="time"')}</div>
      ${grupo('Repetir', fichas('cada', { '': 'Não', 6: '6 em 6 h', 8: '8 em 8 h', 12: '12 em 12 h', 24: 'Todo dia' }, ''))}
      ${campo('Se repetir: por quantos dias', 'dias', 'inputmode="numeric" value="3"')}
      <label class="opcao"><input type="checkbox" name="agenda"> Pôr na agenda do celular</label>
      <button class="botao">Salvar</button>`, async (f) => {
      let tipo = f.elements.avtipo.value;
      if (tipo === 'novo') { tipo = f.elements.avtipoNovo.value.trim(); if (!tipo) return torrada('Escreva a categoria.'); await criarNaLista('avtipo', tipo); }
      const data = f.elements.data.value, cada = Number(f.elements.cada.value), dias = Number(f.elements.dias.value);
      let hora = f.elements.hora.value;
      if (!data) return;
      if (cada && !(Number.isInteger(dias) && dias >= 1 && dias <= 60)) return torrada('Dias: de 1 a 60.');
      if (cada && !hora) hora = new Date().toTimeString().slice(0, 5);
      const l = { rid: banco.novoId(), texto: `${tipo}: ${a.nome}`, data, aids: [a.aid], ...(hora && { hora }), ...(f.elements.nota.value.trim() && { nota: f.elements.nota.value.trim() }),
        ...(cada && { cada, ate: somarDias(data, dias - 1), vezes: Math.ceil((dias * 24) / cada) }) };
      const agenda = f.elements.agenda.checked;
      fechar(); if (await lancar('lembrete', l, 'Aviso criado') && agenda) calendario(l);
    });
  },
  async apagarLembrete(b) { await lancar('lembrete', { rid: b.dataset.id, feito: true }, 'Aviso apagado'); },
  adiar(b) {
    const rid = b.dataset.id;
    const para = (n) => `<button type="button" class="botao claro" data-a="adiarPara" data-id="${rid}" data-n="${n}">Mais ${n} ${n === 1 ? 'dia' : 'dias'}</button>`;
    folha(`<h2>Adiar para quando?</h2>${para(1)}${para(3)}${para(7)}`);
  },
  async adiarPara(b) { fechar(); await lancar('lembrete', { rid: b.dataset.id, data: somarDias([diaLocal(), app.E.lembretes.get(b.dataset.id)?.data || ''].sort()[1], Number(b.dataset.n)) }, 'Lembrete adiado'); },
  virouCarne(b) {
    const a = app.E.animais.get(b.dataset.id), carnes = [...app.E.produtos.values()].filter((p) => p.ativo !== false && categoria(p) === 'carne' && p.un === 'kg');
    folha(`<h2>${esc(a.nome)} virou carne</h2>${carencias().some((t) => t.aids.includes(a.aid)) ? '<p class="erro-caixa carta"><b>Atenção: está em carência. Não usar a carne agora.</b></p>' : ''}${a.lote ? campo('Quantos animais', 'qtd', 'inputmode="numeric" required value="1"') : ''}
      ${carnes.length ? escolha('Que carne', fichas('pid', [...carnes.map((p) => [p.pid, p.nome]), ['', '+ Adicionar']], carnes[0].pid)) : ''}
      ${campo(carnes.length ? 'Nome, se for outra' : 'Que carne', 'nome', 'maxlength="40" placeholder="Ex.: Carne de porco"')}
      ${campo('Quantos quilos deu', 'kg', 'inputmode="decimal" required')}${campo('Preço do quilo na loja (se for vender)', 'preco', 'inputmode="decimal"')}<button class="botao">Mandar pro estoque</button>`, async (f) => {
      let n = 1;
      if (a.lote) { n = precisaNumero(f, 'qtd', 'inteiro'); if (n == null) return; n /= 1000; if (n > a.qtd) return torrada(`Só tem ${a.qtd}.`); }
      const kg = precisaNumero(f, 'kg', 'peso'); if (kg == null) return;
      let preco = 0;
      if (f.elements.preco.value.trim()) { preco = precisaNumero(f, 'preco', 'dinheiro'); if (preco == null) return; }
      let pid = f.elements.pid?.value;
      const novos = [];
      if (!pid) {
        const nome = f.elements.nome.value.trim(); if (!nome) return torrada('Escreva que carne é.');
        const igual = [...app.E.produtos.values()].find((p) => p.ativo !== false && simples(p.nome) === simples(nome));
        if (igual && (categoria(igual) !== 'carne' || igual.un !== 'kg')) return torrada(`“${igual.nome}” já é outro produto. Escreva outro nome.`);
        pid = igual?.pid;
        if (!pid) { pid = banco.novoId(); novos.push({ tipo: 'produto', dados: { pid, nome, preco, un: 'kg', origem: 'sitio', cat: 'carne', ativo: true } }); }
      }
      const atual = app.E.produtos.get(pid);
      if (atual && preco) {
        const { estoque, custo, ...dados } = atual; // estoque e custo continuam os calculados
        novos.push({ tipo: 'produto', dados: { ...dados, preco } });
      }
      fechar();
      const abate = banco.novoId();
      if (await lancarVarios([...novos, { tipo: 'animal_mov', dados: { aid: a.aid, delta: -n, motivo: 'abateu', abate } }, { tipo: 'producao', dados: { pid, qtd: kg, abate } }])) torrada('Carne no estoque.', 'Ver estoque', () => app.ir('estoque'));
    });
  },
  movAnimal(b) {
    const a = app.E.animais.get(b.dataset.id), motivo = b.dataset.motivo;
    const titulo = { nasceu: 'Quantos nasceram?', comprou: 'Quantos comprou?', vendeu: a.lote ? 'Quantos vendeu?' : `Vendeu ${a.nome}?`, morreu: a.lote ? 'Quantos morreram?' : `${a.nome} morreu?` }[motivo];
    const comDinheiro = motivo === 'vendeu' || motivo === 'comprou';
    folha(`<h2>${esc(titulo)}</h2>${a.lote ? campo('Quantos', 'qtd', 'inputmode="numeric" required') : ''}
      ${comDinheiro ? `${campo('Valor total (R$)', 'valor', num)}${grupo('Forma', fichas('forma', { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão' }, 'dinheiro'))}` : ''}<button class="botao">Salvar</button>`, async (f) => {
      let n = 1;
      if (a.lote) { n = precisaNumero(f, 'qtd', 'inteiro'); if (n == null) return; n /= 1000; }
      const sai = motivo === 'vendeu' || motivo === 'morreu';
      if (sai && n > app.E.animais.get(a.aid).qtd) return torrada(`Só tem ${a.qtd}.`);
      const d = { aid: a.aid, delta: sai ? -n : n, motivo };
      if (comDinheiro && f.elements.valor.value.trim()) { d.valor = precisaNumero(f, 'valor', 'dinheiro'); if (d.valor == null) return; d.forma = f.elements.forma.value; }
      fechar(); await lancar('animal_mov', d, 'Anotado');
    });
  },
};

export const FORMULARIOS = {
  async animal(f, { id }) {
    const umSo = f.elements.lote ? f.elements.lote[0].closest('[data-se]').hidden || f.elements.lote.value !== 'grupo' : !app.E.animais.get(id)?.lote;
    const brinco = umSo ? f.elements.brinco.value.trim() : '';
    const nome = f.elements.nome.value.trim() || (brinco && `Brinco ${brinco}`); if (!nome) return torrada('Escreva o nome ou o brinco.');
    if (brinco && animais().some((a) => a.aid !== id && a.brinco === brinco)) return torrada('Esse brinco já está em outro animal.');
    if (animais().some((a) => a.aid !== id && a.nome.toLowerCase() === nome.toLowerCase())) return torrada('Já existe um com esse nome.');
    let especie = f.elements.especie.value;
    if (especie === 'novo') {
      const bicho = f.elements.bicho.value.trim(); if (!bicho) return torrada('Escreva que bicho é.');
      especie = await criarCategoria('bicho', bicho); if (!especie) return;
    }
    const novo = f.elements.gbichoNovo.value.trim();
    if (novo) await criarNaLista('gbicho', novo);
    const meus = [...new Set([...[...f.querySelectorAll('[name=gbicho]:checked')].map((x) => x.value), ...(novo ? [novo] : [])])];
    const d = { aid: id || banco.novoId(), nome, especie, sexo: f.elements.sexo.value, obs: f.elements.obs.value.trim(), fase: f.elements.fase.value, grupos: meus, grupo: '' };
    if (!id) {
      d.lote = !umSo;
      if (d.lote) { const q = precisaNumero(f, 'qtd', 'inteiro'); if (q == null) return; d.qtd = q / 1000; }
    }
    // O que está escondido para este bicho não é gravado.
    if (!umSo) Object.assign(d, { sexo: '', fase: '' }); else if (d.sexo === 'm') d.fase = '';
    const ficha = lerFicha(f, { lote: !umSo }); if (!ficha) return;
    Object.assign(d, ficha);
    const foto = fotoEscolhida(f);
    if (foto) { try { d.foto = await reduzirFoto(foto); } catch { return torrada('Não consegui abrir essa foto. Tente outra.'); } }
    const nasc = f.elements.nasc.value.trim(), quando = nasc ? saude.lerQuando(nasc) : null;
    if (nasc && !quando) return torrada('Nascimento: escreva 10/03/2025 ou só o ano.');
    Object.assign(d, { nasc: quando?.data || '', nascAno: !!quando?.soAno, mae: umSo ? f.elements.mae.value : '', pai: umSo ? f.elements.pai.value : '', paiNome: umSo ? f.elements.paiNome.value.trim() : '' });
    let doses = [];
    if (!id) { doses = saude.vacinasDoCadastro(f, d); if (!doses) return; }
    if (await lancarVarios([{ tipo: 'animal', dados: d }, ...doses], id ? 'Dados mudados' : `${nome} cadastrado`)) app.concluir();
  },
  async vacina(f) {
    const aids = [...f.querySelectorAll('[name=aid]:checked')].map((x) => x.value);
    const remedio = f.elements.remedio.value.trim(), data = f.elements.data.value, rep = f.elements.repetir.value;
    if (!remedio || !data) return;
    if (!aids.length) return torrada('Marque em quem aplicou.');
    const volta = rep === 'outra' ? f.elements.quando.value : rep ? somarDias(data, Number(rep)) : '';
    if (rep === 'outra' && !volta) return torrada('Escolha o dia para repetir.');
    const tid = banco.novoId(), t = { tid, remedio, aids, data, carencia: f.elements.carencia.value };
    const varios = [{ tipo: 'tratamento', dados: t }];
    const l = volta && { rid: banco.novoId(), de: tid, texto: `Repetir ${remedio}`, data: volta, aids, remedio };
    if (l) varios.push({ tipo: 'lembrete', dados: l });
    // Uma dose nova resolve o lembrete antigo do mesmo remédio nos mesmos animais.
    for (const a of lembretesAbertos()) {
      const de = app.E.tratamentos.find((x) => x.tid === a.de);
      // Anotar uma dose antiga não apaga o lembrete de uma mais nova.
      if (a.remedio?.toLowerCase() === remedio.toLowerCase() && a.aids.every((x) => aids.includes(x)) && (!de || data >= de.data))
        varios.push({ tipo: 'lembrete', dados: { rid: a.rid, feito: true, de: tid } });
    }
    if (await lancarVarios(varios, volta ? `Anotado. Repetir ${dataBr(volta)}` : 'Anotado')) app.concluir(l && (() => perguntarCalendario(l)));
  },
};

// Com o app aberto, avisa na hora marcada. Com ele fechado, quem toca é a agenda do celular.
const avisados = new Set();
setInterval(() => {
  if (!app.E) return;
  const agora = new Date(), hoje = diaLocal(agora), hora = agora.toTimeString().slice(0, 5);
  for (const l of lembretesAbertos()) {
    if (l.data !== hoje || !l.hora || l.hora > hora || avisados.has(l.rid + l.data + l.hora)) continue;
    avisados.add(l.rid + l.data + l.hora); navigator.vibrate?.(300); torrada(`Hora: ${l.texto}`);
  }
}, 30000);
