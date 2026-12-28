// Perfil: a própria senha e e-mail, demonstração e começar de verdade.
import * as banco from './banco.js';
import { MARCA } from './marca.js';
import { app, esc, autor, campo, folha, fechar, torrada, confirmar } from './comum.js';
import { senha, verificarSenhas } from './equipe.js';

// A foto é cortada em quadrado e diminuída antes de guardar.
export async function escolherFoto(arquivo) {
  let foto = '';
  if (arquivo) try {
    const img = await createImageBitmap(arquivo), lado = Math.min(img.width, img.height), tela = document.createElement('canvas');
    tela.width = tela.height = 192;
    tela.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 192, 192);
    foto = tela.toDataURL('image/jpeg', 0.82);
  } catch { return torrada('Não abriu essa imagem. Tente outra.'); }
  try { await banco.salvarFoto(foto); torrada(foto ? 'Foto salva' : 'Foto tirada'); app.desenhar(); } catch (e) { torrada(e.message); }
}

const emailCampo = (valor) => campo('E-mail', 'email', `type="email" autocapitalize="none" required value="${esc(valor)}"`);
const duas = `${senha('senha', 'Senha nova (6 ou mais)', 'minlength="6" autocomplete="new-password"')}${senha('repete', 'Escreva a senha de novo', 'minlength="6" autocomplete="new-password"')}`;

async function salvar(uid, email, novaSenha, aviso) {
  try { await banco.mudarAcesso(uid, email, novaSenha); fechar(); torrada(aviso); app.desenhar(); } catch (e) { torrada(e.message); }
}
export function trocarSenha(uid, nome) {
  folha(`<h2>Senha nova${nome ? ` de ${esc(nome)}` : ''}</h2>${duas}<button class="botao">Trocar a senha</button>`, async (f) => {
    const nova = verificarSenhas(f); if (nova) await salvar(uid, null, nova, 'Senha trocada');
  });
}
export function trocarEmail(uid, atual, nome) {
  folha(`<h2>E-mail novo${nome ? ` de ${esc(nome)}` : ''}</h2>${emailCampo(atual)}<button class="botao">Trocar o e-mail</button>`, async (f) => {
    const novo = f.elements.email.value.trim().toLowerCase(); if (novo) await salvar(uid, novo, null, 'E-mail trocado');
  });
}

const demonstracao = () => (banco.demo
  ? `<div class="carta aviso"><h2>Demonstração ligada</h2><p>Os dados são inventados. Nada é salvo nem enviado.</p></div>
     <button class="botao" data-a="demo" data-sim="">Sair da demonstração</button>`
  : `<h2 class="titulo-grupo">Testar o app</h2><div class="duas"><button class="botao claro" data-a="demo" data-sim="1">Demonstração</button>
     ${banco.admin() ? '<button class="botao perigo" data-a="zerarTudo">Zerar e começar</button>' : ''}</div>
     <p class="apoio">Demonstração mostra dados inventados.${banco.admin() ? ' Zerar apaga os testes e começa de verdade.' : ''}</p>`);

export const TELAS = {
  perfil() {
    const s = banco.situacao.sessao;
    const foto = banco.minhaFoto();
    const quem = `<div class="perfil-topo">${foto ? `<img src="${esc(foto)}" alt="">` : `<img src="${MARCA}" alt="">`}<h2>${esc(autor())}</h2>${s ? `<span>${esc(s.email || '')}</span><span class="apoio">${banco.admin() ? 'Administrador' : 'Funcionário'}</span>` : ''}
      <label class="botao claro">${foto ? 'Trocar foto' : 'Colocar foto ou logo'}<input type="file" accept="image/*" data-a="foto" hidden></label>
      ${foto ? '<button class="link" data-a="tirarFoto">Tirar a foto</button>' : ''}</div>`;
    const conta = !s ? '' : `<button class="botao" data-a="minhaSenha">Trocar minha senha</button>
      ${banco.admin() ? '<button class="botao claro" data-a="meuEmail">Trocar meu e-mail</button>' : ''}`;
    return { titulo: 'Meu perfil', corpo: `${quem}${conta}<!--pessoas-->${demonstracao()}${s ? '<button class="link perigo" data-a="excluirMinha">Excluir minha conta</button>' : ''}` };
  },
};

export const ACOES = {
  excluirMinha() {
    confirmar('Excluir sua conta?', 'Você sai do app e não entra mais. O que lançou continua.', 'Excluir minha conta', async () => {
      try { await banco.excluirConta(banco.meuId()); await banco.sair(); location.reload(); } catch (e) { torrada(e.message); }
    });
  },
  tirarFoto() { escolherFoto(null); },
  minhaSenha() { trocarSenha(banco.meuId()); },
  meuEmail() { trocarEmail(banco.meuId(), banco.situacao.sessao.email || ''); },
  demo(b) { banco.ligarDemo(Boolean(b.dataset.sim)); location.reload(); },
  zerarTudo() {
    if (!banco.temNuvem) return confirmar('Zerar tudo?', 'Apaga o que está neste celular.', 'Zerar', async () => { await banco.zerar(); location.reload(); });
    folha(`<h2>Zerar e começar de verdade?</h2><p>Apaga vendas, estoque, animais, clientes e tarefas nos dois celulares. Não dá para desfazer. Os logins continuam.</p>
      <button type="button" class="botao claro" data-a="copia">Guardar uma cópia antes</button>${campo('Para confirmar, escreva ZERAR', 'palavra', 'required autocapitalize="characters"')}<button class="botao perigo">Zerar tudo</button>`, async (f) => {
      if (f.elements.palavra.value.trim().toUpperCase() !== 'ZERAR') return torrada('Escreva ZERAR.');
      try { await banco.zerar(); fechar(); torrada('Zerado. Pode começar.'); } catch (e) { torrada(e.message); }
    });
  },
};
