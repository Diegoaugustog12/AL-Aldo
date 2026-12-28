// Aviso com o app fechado: este celular se inscreve e o robô do GitHub manda na hora.
import * as banco from './banco.js';
import { app, torrada } from './comum.js';

const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const suporta = () => banco.temNuvem && !banco.demo && 'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis;

export const cartaAvisos = () => (!suporta() || Notification.permission === 'granted' ? ''
  : '<button class="botao claro" data-a="ligarAvisos">Avisar mesmo com o app fechado</button>');

// Também roda sozinho a cada abertura: troca de login ou de endereço se acerta sem ninguém tocar.
export async function inscrever() {
  const chave = await banco.chavePush();
  if (!chave) return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) }));
  await banco.guardarPush(sub.toJSON());
  return true;
}

export const ACOES = {
  async ligarAvisos() {
    if ((await Notification.requestPermission()) !== 'granted') return torrada('Libere as notificações nos ajustes do celular.');
    try {
      if (!(await inscrever())) return torrada('O aviso ainda está sendo preparado. Tente daqui a pouco.');
      torrada('Avisos ligados neste celular'); app.desenhar();
    } catch { torrada('Não consegui ligar. Confira a internet. No iPhone, instale o app na tela de início.'); }
  },
};
let feito = false;
export function manterInscrito() {
  if (feito || !suporta() || Notification.permission !== 'granted' || !banco.situacao.sessao) return;
  feito = true;
  inscrever().catch(() => { feito = false; });
}
