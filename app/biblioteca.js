// Biblioteca de vacinas e remédios: resumo curto para quem cuida do bicho. Não traz dose: ela muda de marca para marca.
import { esc, simples, campo } from './comum.js';

// [nome, tipo, bichos, para que serve, quando, cuidado]. Bichos: b=boi/vaca c=cabra/ovelha p=porco e=cavalo/burro g=galinha
const I = [
  ['Brucelose', 'vacina', 'b', 'Evita aborto. Passa para gente.', 'Só bezerra, uma vez, dos 3 aos 8 meses. Obrigatória.', 'Quem aplica é veterinário ou vacinador dele. Nunca em macho.'],
  ['Clostridiose (manqueira, botulismo, tétano)', 'vacina', 'bc', 'Evita manqueira, botulismo, tétano e morte repentina.', 'Boi: aos 4 meses. Cabra e ovelha: aos 2 meses. Reforço em 30 dias, depois 1 vez por ano.', 'Na fêmea prenhe, cerca de 30 dias antes do parto, protege a cria.'],
  ['Raiva', 'vacina', 'bce', 'Evita raiva, que não tem cura e passa para gente.', 'A partir dos 3 meses, reforço em 30 dias, depois 1 vez por ano.', 'Obrigatória onde há foco. Bicho babando ou caído: não mexa e chame a defesa agropecuária.'],
  ['Leptospirose', 'vacina', 'bce', 'Evita aborto e doença que passa para gente.', 'A partir dos 4 meses, reforço em 30 dias, depois a cada 6 meses.', 'Só onde o veterinário indicar.'],
  ['IBR e BVD (aborto)', 'vacina', 'b', 'Evita aborto e falha de cria.', 'Antes de cobrir, com reforço em 30 dias, depois 1 vez por ano.', 'Algumas marcas não podem em prenhe: veja o frasco.'],
  ['Paratifo (diarreia de bezerro)', 'vacina', 'b', 'Evita diarreia grave no bezerro.', 'Na vaca no fim da prenhez e no bezerro dos 15 aos 20 dias.', 'Indicada onde já deu o problema.'],
  ['Micoplasma (pneumonia)', 'vacina', 'p', 'Evita tosse e pneumonia.', 'Leitão a partir de 21 dias, reforço 3 semanas depois.', ''],
  ['Circovírus', 'vacina', 'p', 'Evita emagrecimento e morte de leitão.', 'Leitão dos 21 aos 42 dias.', 'Umas marcas pedem reforço.'],
  ['Parvovirose, leptospirose e erisipela', 'vacina', 'p', 'Evita aborto, leitegada pequena e erisipela.', 'Porca antes da primeira cobertura (2 doses) e depois de cada parto. Cachaço a cada 6 meses.', ''],
  ['Colibacilose (porca prenhe)', 'vacina', 'p', 'Protege os leitões da diarreia pelo colostro.', 'Porca no fim da prenhez, antes do parto.', ''],
  ['Rinite atrófica', 'vacina', 'p', 'Evita espirro e focinho torto.', 'Porca antes do parto; leitão com 21 e 42 dias.', 'Indicada onde há o problema.'],
  ['Tétano', 'vacina', 'e', 'Evita tétano, muito grave em cavalo.', 'Aos 4 meses, reforço em 30 dias, depois 1 vez por ano.', 'Égua prenhe: reforço um mês antes do parto.'],
  ['Encefalomielite', 'vacina', 'e', 'Evita doença do sistema nervoso.', 'Aos 4 meses, reforço em 30 dias, depois 1 vez por ano.', ''],
  ['Influenza (gripe)', 'vacina', 'e', 'Evita gripe.', 'Aos 6 meses, reforço em 30 dias, depois a cada 6 meses.', 'Costuma ser pedida para transportar.'],
  ['Herpes (aborto da égua)', 'vacina', 'e', 'Evita aborto e doença respiratória.', 'Égua prenhe, no 5º, 7º e 9º mês.', 'Com veterinário.'],
  ['Garrotilho', 'vacina', 'e', 'Evita inchaço e pus embaixo do queixo.', 'Potro a partir de 5 ou 6 meses, onde há o problema.', ''],
  ['Marek', 'vacina', 'g', 'Evita paralisia nas aves.', 'No 1º dia de vida.', 'Pintinho de granja costuma vir vacinado.'],
  ['Newcastle', 'vacina', 'g', 'Evita a “tristeza” das aves.', 'Aos 7 e 21 dias; poedeira repete de 3 em 3 meses.', 'Vai no olho ou na água, conforme o frasco.'],
  ['Bouba', 'vacina', 'g', 'Evita caroços na crista e na cara.', 'Do 10º ao 35º dia, furando a asa.', ''],
  ['Gumboro', 'vacina', 'g', 'Protege a defesa dos pintos.', 'Aos 14 e 28 dias.', 'No olho ou na água, sem cloro.'],
  ['Bronquite infecciosa', 'vacina', 'g', 'Evita doença respiratória e queda de ovos.', 'Na primeira semana, onde há o problema.', ''],
  ['Coriza', 'vacina', 'g', 'Evita cara inchada e catarro.', 'Dos 35 aos 45 dias.', 'Indicada onde há o problema.'],
  ['Cura do umbigo (iodo)', 'remédio', 'bcpe', 'Evita bicheira e infecção no recém-nascido.', 'Logo ao nascer e nos 2 ou 3 dias seguintes.', 'Molhe o umbigo inteiro.'],
  ['Vermífugo', 'remédio', 'bcpeg', 'Mata verme.', 'Depende do bicho e do pasto. Cabra e ovelha: olhe a cor do olho (Famacha) antes.', 'Respeite a espera do leite, ovo e carne. Trocar toda hora cria verme resistente.'],
  ['Ivermectina', 'remédio', 'bcpe', 'Verme, berne e piolho.', 'Conforme o frasco.', 'Muitas marcas são proibidas em vaca, cabra ou ovelha que dá leite.'],
  ['Doramectina', 'remédio', 'bcp', 'Verme, berne e bicheira.', 'Conforme o frasco.', 'Espera longa na carne; pode não servir para quem dá leite.'],
  ['Albendazol', 'remédio', 'bc', 'Verme.', 'Conforme o frasco.', 'Não dar no começo da prenhez.'],
  ['Levamisol', 'remédio', 'bcpg', 'Verme.', 'Conforme o frasco.', 'Passar da dose intoxica: pese o bicho.'],
  ['Closantel', 'remédio', 'bc', 'Verme que chupa sangue (haemonchus) e berne.', 'Conforme o frasco.', 'Passar da dose pode cegar.'],
  ['Carrapaticida', 'remédio', 'bce', 'Carrapato e mosca.', 'Quando houver carrapato, repetindo conforme o frasco.', 'Use luva. Produto com amitraz não pode em cavalo.'],
  ['Mata-bicheira', 'remédio', 'bcpe', 'Bicheira e proteção de ferida.', 'Limpar a ferida e aplicar até sarar.', ''],
  ['Oxitetraciclina (antibiótico)', 'remédio', 'bcp', 'Infecção, casco, tristeza.', 'Só com orientação do veterinário.', 'Leite e carne têm espera: veja o frasco.'],
  ['Penicilina (antibiótico)', 'remédio', 'bcpe', 'Infecção e ferida.', 'Só com orientação do veterinário.', 'Tem espera no leite e na carne.'],
  ['Remédio de mamite', 'remédio', 'bc', 'Inflamação no úbere.', 'Depois de tirar o leite, com o teto limpo.', 'Não use o leite até o fim da espera.'],
  ['Remédio de tristeza parasitária', 'remédio', 'b', 'Febre e fraqueza por carrapato.', 'Assim que o veterinário confirmar.', 'É urgente: chame o veterinário.'],
  ['Anti-inflamatório', 'remédio', 'bcpe', 'Dor, febre e inchaço.', 'Só com orientação do veterinário.', 'Alguns são proibidos em bicho de leite ou carne.'],
  ['Soro antitetânico', 'remédio', 'ecb', 'Proteção na hora de ferida funda.', 'Logo depois do ferimento.', 'Com veterinário.'],
  ['Ferro para leitão', 'remédio', 'p', 'Evita anemia.', 'Por volta do 3º dia de vida.', ''],
  ['Vitaminas (ADE)', 'remédio', 'bcpeg', 'Reforço para fraqueza.', 'Quando o veterinário indicar.', ''],
  ['Amprólio (coccidiose)', 'remédio', 'g', 'Diarreia com sangue nos pintos.', 'Na água, pelos dias que o frasco manda.', 'Veja se pode em poedeira.'],
];
const LETRA = { bovino: 'b', cabra: 'c', porco: 'p', cavalo: 'e', galinha: 'g' };
export const ITENS = I.map(([nome, tipo, bichos, para, quando, cuidado]) => ({ nome, tipo, bichos, para, quando, cuidado }));
export const achar = (nome) => ITENS.find((x) => simples(x.nome) === simples(nome.trim()));
const servem = (tipo) => ITENS.filter((x) => !LETRA[tipo] || x.bichos.includes(LETRA[tipo]));
export function sugerir(texto, tipo) {
  const t = simples(texto.trim());
  return t.length < 2 || achar(texto) ? [] : servem(tipo).filter((x) => simples(x.nome).includes(t)).slice(0, 5);
}

/** Resumo, e a "bula" que abre no "Saber mais". */
export function resumoDe(nome) {
  const x = achar(nome);
  if (!x) return '';
  return `<div class="bula"><p><b>${x.tipo === 'vacina' ? 'Vacina' : 'Remédio'}:</b> ${esc(x.para)}</p>
    <details><summary>Saber mais</summary>
      <p><b>Quando:</b> ${esc(x.quando)}</p>${x.cuidado ? `<p><b>Cuidado:</b> ${esc(x.cuidado)}</p>` : ''}
      <p><b>Horário:</b> de manhã cedo ou fim de tarde, sem calor.${x.tipo === 'vacina' ? ' Vacina fica na geladeira, sem congelar.' : ''}</p>
      <p><b>Dose e espera:</b> estão no frasco. Na dúvida, veterinário.</p>
      <label class="campo">Outra dúvida?<input data-duvida="${esc(x.nome)}" autocomplete="off" placeholder="Ex.: pode em vaca prenhe?"></label>
      <a class="botao claro" target="_blank" rel="noopener" href="${linkBusca(x.nome, '')}">Procurar a bula na internet</a>
    </details></div>`;
}
const linkBusca = (nome, duvida) => `https://www.google.com/search?q=${encodeURIComponent(`bula veterinária ${nome} ${duvida}`.trim())}`;

/** Campo de nome que sugere enquanto se digita. `bicho` limita as sugestões. */
export const campoRemedio = (nome, bicho, valor = '', extra = '') => `<div class="remedio" data-bicho="${bicho || ''}">
  ${campo('Nome da vacina ou remédio', nome, `maxlength="60" placeholder="Comece a escrever" value="${esc(valor)}" ${extra}`)}
  <div class="sugestoes"></div><div class="resumo-bula">${resumoDe(valor)}</div></div>`;

function atualizar(caixa) {
  const campoNome = caixa.querySelector('input');
  caixa.querySelector('.sugestoes').innerHTML = sugerir(campoNome.value, caixa.dataset.bicho).map((x) => `<button type="button" data-nome="${esc(x.nome)}">${esc(x.nome)}<small>${x.tipo}</small></button>`).join('');
  const resumo = caixa.querySelector('.resumo-bula'), atual = achar(campoNome.value)?.nome || '';
  if (resumo.dataset.de !== atual) { resumo.dataset.de = atual; resumo.innerHTML = resumoDe(atual); }
}
document.addEventListener('input', (ev) => {
  const caixa = ev.target.closest?.('.remedio');
  if (ev.target.dataset?.duvida) ev.target.closest('details').querySelector('a').href = linkBusca(ev.target.dataset.duvida, ev.target.value);
  else if (caixa) atualizar(caixa);
});
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('.sugestoes button');
  if (!b) return;
  const caixa = b.closest('.remedio');
  caixa.querySelector('input').value = b.dataset.nome;
  atualizar(caixa);
});
