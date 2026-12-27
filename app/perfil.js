// Perfil: a própria senha e e-mail, demonstração e começar de verdade.
import * as banco from './banco.js';
import { app, esc, autor, campo, folha, fechar, torrada, confirmar } from './comum.js';
import { senha, verificarSenhas } from './equipe.js';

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
     <p class="apoio">Demonstração mostra dados inventados. Zerar apaga os testes e começa de verdade.</p>`);

export const TELAS = {
  perfil() {
    const s = banco.situacao.sessao;
    const conta = !s ? '' : `<div class="carta"><h2>${esc(autor())}</h2><span>${esc(s.email || '')}</span><span class="apoio">${banco.admin() ? 'Administrador' : 'Funcionário'}</span></div>
      <button class="botao" data-a="minhaSenha">Trocar minha senha</button>
      ${banco.admin() ? '<button class="botao claro" data-a="meuEmail">Trocar meu e-mail</button><button class="botao claro" data-a="ir" data-tela="equipe">Senhas e e-mails da equipe</button><p class="apoio">Esqueceu a senha? Outro administrador troca para você.</p>' : ''}`;
    return { titulo: 'Meu perfil', corpo: `${conta}${demonstracao()}` };
  },
};

export const ACOES = {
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
