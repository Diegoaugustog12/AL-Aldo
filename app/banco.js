// Guarda tudo no celular e conversa com a nuvem (Supabase) quando há internet.
import { CONFIG } from './config.js';
import { ordenar } from './nucleo.js';

// Demonstração: dados inventados, só na memória.
export const demo = (() => { try { return localStorage.getItem('sitio-demo') === '1'; } catch { return false; } })();
export const ligarDemo = (sim) => { try { localStorage.setItem('sitio-demo', sim ? '1' : ''); } catch { /* sem guardar */ } };
export const temNuvem = !demo && Boolean(CONFIG.url && CONFIG.chave);
// O modo teste usa outro banco: dado de teste nunca sobe para a nuvem.
const NOME = temNuvem ? `sitio-${new URL(CONFIG.url).host}` : 'sitio-teste';

export const lancamentos = new Map();
export const AREAS = ['vender', 'estoque', 'encomendas', 'dinheiro', 'producao', 'animais', 'arquivar'];
export let equipe = [], convites = [];
export const situacao = { sessao: null, enviando: false, erro: null, precisaEntrar: false, soMemoria: false };
let bd = null, avisar = () => {}, rodando = null, repetir = false, ultimoSeq = 0;

const pedido = (r) => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
function gravar(fn) {
  if (!bd) return Promise.resolve();
  return new Promise((ok, falha) => {
    const t = bd.transaction(['lancamentos', 'meta'], 'readwrite');
    fn(t.objectStore('lancamentos'), t.objectStore('meta'));
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => falha(t.error);
  });
}

export async function abrir(aoMudar) {
  avisar = aoMudar;
  if (demo) { situacao.soMemoria = true; return; }
  try {
    const r = indexedDB.open(NOME, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('lancamentos', { keyPath: 'id' });
      r.result.createObjectStore('meta');
    };
    bd = await pedido(r);
    const t = bd.transaction(['lancamentos', 'meta']);
    const [lista, sessao, seq, gente] = await Promise.all([
      pedido(t.objectStore('lancamentos').getAll()),
      pedido(t.objectStore('meta').get('sessao')),
      pedido(t.objectStore('meta').get('seq')),
      pedido(t.objectStore('meta').get('equipe'))]);
    for (const l of lista) lancamentos.set(l.id, l);
    situacao.sessao = sessao || null;
    ultimoSeq = seq || 0;
    equipe = gente || [];
    navigator.storage?.persist?.().catch(() => {});
  } catch (e) {
    if (temNuvem) throw e; // Com dados de verdade, não finge que está salvando.
    bd = null; situacao.soMemoria = true;
  }
  if (temNuvem) {
    addEventListener('online', sincronizar);
    addEventListener('offline', () => avisar());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
    setInterval(() => { if (!document.hidden) sincronizar(); }, 20000);
    sincronizar();
  }
}

export const pendentes = () => [...lancamentos.values()].filter((l) => !l.enviado).length;
export const recusados = () => [...lancamentos.values()].filter((l) => l.enviado === 2).length;

// Sem nuvem (ou banco ainda sem equipe.sql) quem está no aparelho pode tudo.
export const ativo = () => situacao.sessao?.ativo !== false;
export const admin = () => !temNuvem || situacao.sessao?.admin !== false;
export const pode = (area) => admin() || (situacao.sessao?.areas || AREAS).includes(area);
export const meuId = () => situacao.sessao?.uid || '';

export function novoId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let ultimoInstante = 0;
export async function lancar(varios, autor) {
  const novos = varios.map(({ tipo, dados }) => {
    // Dois lançamentos seguidos nunca têm a mesma hora, para a ordem ser sempre a mesma.
    ultimoInstante = Math.max(Date.now(), ultimoInstante + 1);
    return { id: novoId(), tipo, dados, autor, criado_em: new Date(ultimoInstante).toISOString(), enviado: 0 };
  });
  await gravar((s) => novos.forEach((l) => s.put(l))); // Só confirma na tela depois de gravado.
  novos.forEach((l) => lancamentos.set(l.id, l));
  avisar(true);
  if (temNuvem) sincronizar();
  return novos;
}

export async function importar(lista) {
  const campos = (l) => l && typeof l.id === 'string' && typeof l.tipo === 'string' && l.dados && !isNaN(Date.parse(l.criado_em));
  if (!Array.isArray(lista) || !lista.every(campos)) throw new Error('Arquivo não reconhecido');
  const novos = lista.filter((l) => !lancamentos.has(l.id))
    .map((l) => ({ id: l.id, tipo: l.tipo, dados: l.dados, autor: l.autor, criado_em: l.criado_em, enviado: 0 }));
  await gravar((s) => novos.forEach((l) => s.put(l)));
  novos.forEach((l) => lancamentos.set(l.id, l));
  avisar(true);
  if (temNuvem) sincronizar();
  return novos.length;
}

// ---------- Nuvem ----------
async function chamar(caminho, opcoes = {}, comSessao = true) {
  const aborta = new AbortController();
  const relogio = setTimeout(() => aborta.abort(), 20000);
  try {
    return await fetch(CONFIG.url.replace(/\/$/, '') + caminho, { ...opcoes, signal: aborta.signal, cache: 'no-store',
      headers: { apikey: CONFIG.chave, 'Content-Type': 'application/json',
        ...(comSessao ? { Authorization: `Bearer ${situacao.sessao.acesso}` } : {}), ...opcoes.headers } });
  } finally { clearTimeout(relogio); }
}

export async function chavePush() {
  const r = await chamar('/rest/v1/push_chaves?select=publica');
  return r.ok ? (await r.json())[0]?.publica : null;
}
export async function guardarPush(dados) {
  const r = await chamar('/rest/v1/rpc/guardar_push', { method: 'POST', body: JSON.stringify({ dados }) });
  if (!r.ok) throw new Error('push');
}

async function guardarSessao(j, extra = {}) {
  const antes = situacao.sessao?.uid === j.user.id ? situacao.sessao : {};
  situacao.sessao = { ...antes, ...extra, acesso: j.access_token, renova: j.refresh_token, vence: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email || antes.email };
  situacao.precisaEntrar = false;
  await gravar((_, m) => m.put(situacao.sessao, 'sessao'));
}

async function auth(caminho, corpo, semRede) {
  try { return await chamar(caminho, { method: 'POST', body: JSON.stringify(corpo) }, false); } catch { throw new Error(semRede); }
}

export async function entrar(email, senha) {
  const r = await auth('/auth/v1/token?grant_type=password', { email, password: senha }, 'Sem internet. Para entrar pela primeira vez, precisa de internet.');
  if (r.status === 400) throw new Error('E-mail ou senha não conferem.');
  if (!r.ok) throw new Error('A nuvem não respondeu. Tente de novo daqui a pouco.');
  await comecar(await r.json());
}

export async function recuperar(email, volta) {
  const r = await auth(`/auth/v1/recover?redirect_to=${encodeURIComponent(volta)}`, { email }, 'Precisa de internet.');
  if (r.status === 429) throw new Error('Muitos pedidos. Tente daqui a uma hora.');
  if (!r.ok) throw new Error('Não deu para mandar o e-mail. Peça ao administrador para trocar a senha.');
}
export async function senhaPeloLink(token, senha) {
  const r = await chamar('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: senha }), headers: { Authorization: `Bearer ${token}` } }, false);
  if (r.ok) return;
  // O Supabase recusa também senha repetida ou fraca: não é o link.
  const corpo = await r.json().catch(() => ({})), codigo = corpo.error_code || corpo.code;
  if (codigo === 'same_password') throw new Error('Essa já é a sua senha. Volte e entre com ela.');
  if (codigo === 'weak_password') throw new Error('Senha fraca. Use outra, com letras e números.');
  if (r.status === 401 || r.status === 403) throw new Error('O link venceu. Peça outro.');
  throw new Error('Não deu para trocar a senha. Tente de novo.');
}

export async function cadastrar({ email, senha, convite }) {
  const r = await auth('/auth/v1/signup', { email, password: senha, data: { convite } }, 'Sem internet. Para criar o cadastro, precisa de internet.');
  const j = await r.json().catch(() => ({}));
  const codigo = j.error_code || j.code;
  if (codigo === 'user_already_exists') throw new Error('Este e-mail já tem senha. Toque em Já tenho senha.');
  if (codigo === 'weak_password') throw new Error('Senha fraca. Use pelo menos 6 letras ou números.');
  if (codigo === 'signup_disabled') throw new Error('O cadastro pelo app ainda não foi ligado.');
  if (r.status >= 500 && convite) throw new Error('E-mail ou link não conferem. Confira o e-mail ou peça um link novo.');
  if (!r.ok || !j.access_token) throw new Error('Não deu para criar o cadastro. Fale com o administrador.');
  try { await comecar(j); } catch (e) { await sair(); throw e; }
  if (!ativo()) { await sair(); throw new Error('E-mail ou link não conferem. Confira o e-mail ou peça um link novo.'); }
}

async function comecar(j) {
  if (situacao.sessao && situacao.sessao.uid !== j.user.id) await limpar(); // Outra pessoa neste celular.
  await guardarSessao(j);
  try { await meuAcesso(); } catch (e) { await sair(); throw e; }
  avisar(true);
  sincronizar();
}

// Apaga o que veio da nuvem; o que ainda não foi enviado fica.
async function limpar() {
  const fora = [...lancamentos.values()].filter((l) => l.enviado === 1).map((l) => l.id);
  equipe = []; convites = []; ultimoSeq = 0;
  await gravar((s, m) => { fora.forEach((id) => s.delete(id)); m.put(0, 'seq'); m.put([], 'equipe'); });
  fora.forEach((id) => lancamentos.delete(id));
}

export async function sair() {
  await limpar();
  situacao.sessao = null;
  await gravar((_, m) => m.delete('sessao'));
}

// Confere o que este login pode fazer. Se mudou, baixa tudo de novo.
async function meuAcesso() {
  const s = situacao.sessao;
  let r = await chamar(`/rest/v1/membros?select=*&user_id=eq.${s.uid}`);
  if (r.status === 401) { await renovar(); r = await chamar(`/rest/v1/membros?select=*&user_id=eq.${s.uid}`); }
  if (!r.ok) throw new Error(`nuvem ${r.status}`);
  let [m] = await r.json();
  // Excluído pelo administrador: quem já usava este aparelho fica sem acesso.
  if (!m && s.ativo !== undefined) m = { nome: s.nome, ativo: false, admin: false, areas: [], grupos: [] };
  if (!m) throw new Error('Este login ainda não foi liberado para o sítio.');
  const novo = { nome: m.nome, ativo: m.ativo !== false, admin: m.ativo === undefined || m.admin, areas: m.areas || AREAS, grupos: m.grupos || [], email: m.email || s.email };
  const chave = (x) => JSON.stringify([x.ativo, x.admin, x.areas, x.grupos]);
  const mudou = s.ativo !== undefined && chave(s) !== chave(novo);
  if (mudou) await limpar();
  await conferirZeragem();
  Object.assign(situacao.sessao, novo);
  await gravar((_, meta) => meta.put(situacao.sessao, 'sessao'));
  if (novo.ativo && m.ativo !== undefined) {
    const t = await chamar('/rest/v1/membros?select=*&order=nome.asc');
    if (t.ok) {
      const nomes = await chamar('/rest/v1/apelidos?select=alvo,nome');
      const meus = new Map((nomes.ok ? await nomes.json() : []).map((a) => [a.alvo, a.nome]));
      const lista = (await t.json()).map((x) => ({ ...x, nome_real: x.nome, nome: meus.get(x.user_id) || x.nome }));
      if (JSON.stringify(lista) !== JSON.stringify(equipe)) { equipe = lista; await gravar((_, meta) => meta.put(equipe, 'equipe')); return true; }
    }
  }
  if (novo.ativo && novo.admin && m.ativo !== undefined) {
    const c = await chamar('/rest/v1/convites?select=*&order=nome.asc');
    const lista = c.ok ? await c.json() : [];
    if (JSON.stringify(lista) !== JSON.stringify(convites)) { convites = lista; return true; }
  }
  return mudou;
}

// Depois de "Zerar e começar", cada celular apaga o que é de antes.
async function conferirZeragem() {
  const r = await chamar('/rest/v1/zeragem?select=quando');
  if (!r.ok) return; // Banco ainda sem essa parte.
  const [z] = await r.json();
  if (!z || z.quando === situacao.sessao.zerado) return;
  const fora = [...lancamentos.values()].filter((l) => Date.parse(l.criado_em) <= Date.parse(z.quando)).map((l) => l.id);
  situacao.sessao.zerado = z.quando; ultimoSeq = 0;
  await gravar((s, m) => { fora.forEach((id) => s.delete(id)); m.put(0, 'seq'); m.put(situacao.sessao, 'sessao'); });
  fora.forEach((id) => lancamentos.delete(id));
  avisar(true);
}

async function funcao(nome, dados) {
  let r;
  try {
    if (situacao.sessao.vence - Date.now() < 60000) await renovar();
    r = await chamar(`/rest/v1/rpc/${nome}`, { method: 'POST', body: JSON.stringify(dados) });
  } catch { throw new Error('Não salvou. Confira a internet e tente de novo.'); }
  if (r.ok) return;
  const j = await r.json().catch(() => ({}));
  throw new Error(/email_em_uso/.test(j.message) ? 'Esse e-mail já é de outra pessoa.' : /email_invalido/.test(j.message) ? 'Confira o e-mail.' : /ultimo_admin/.test(j.message) ? 'É o único administrador. Cadastre outro antes.' : 'A nuvem não deixou salvar.');
}
export async function mudarAcesso(alvo, email, senha) {
  await funcao('mudar_acesso', { alvo, novo_email: email, nova_senha: senha });
  if (email && alvo === meuId()) situacao.sessao.email = email;
  await sincronizar();
}
// Foto do perfil: na nuvem, para a equipe ver; sem nuvem, só neste aparelho.
export const minhaFoto = () => { try { return temNuvem ? equipe.find((m) => m.user_id === meuId())?.foto || '' : localStorage.getItem('sitio-foto') || ''; } catch { return ''; } };
export async function salvarFoto(foto) {
  if (!temNuvem) { try { localStorage.setItem('sitio-foto', foto); } catch { /* sem guardar */ } return; }
  await funcao('salvar_foto', { foto });
  await sincronizar();
}
export async function apelidar(alvo, nome) {
  if (nome && nome !== equipe.find((m) => m.user_id === alvo)?.nome_real) await comSessao('/rest/v1/apelidos?on_conflict=dono,alvo', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ dono: meuId(), alvo, nome }) })
    .catch(() => { throw new Error('Não salvou. Confira a internet.'); });
  else await comSessao(`/rest/v1/apelidos?alvo=eq.${alvo}`, { method: 'DELETE' }).catch(() => { throw new Error('Não salvou. Confira a internet.'); });
  await sincronizar();
}
export async function excluirConta(alvo) {
  await funcao('excluir_conta', { alvo });
  if (alvo !== meuId()) await sincronizar();
}
export async function zerar() {
  if (temNuvem) { await funcao('zerar_tudo', {}); return sincronizar(); }
  await gravar((s) => s.clear());
  lancamentos.clear();
}

async function gravarConvite(caminho, opcoes) {
  try { await comSessao(caminho, opcoes); }
  catch (e) { throw new Error(e.message === 'nuvem 404' ? 'Falta rodar o código novo no Supabase.' : 'Não salvou. Confira a internet e tente de novo.'); }
  await sincronizar();
}
export const convidar = (c) => gravarConvite('/rest/v1/convites?on_conflict=email', { method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(c) });
export const cancelarConvite = (email) => gravarConvite(`/rest/v1/convites?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });

export async function mudarMembro(uid, dados) {
  let r;
  try { r = await comSessao(`/rest/v1/membros?user_id=eq.${uid}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(dados) }); }
  catch { throw new Error('Não salvou. Confira a internet e tente de novo.'); }
  await sincronizar();
  return r;
}

async function renovar() {
  const r = await chamar('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: situacao.sessao.renova }) }, false);
  if (r.ok) return guardarSessao(await r.json());
  if (r.status === 400 || r.status === 401 || r.status === 403) situacao.precisaEntrar = true;
  throw new Error('sessao');
}

async function comSessao(caminho, opcoes) {
  if (situacao.sessao.vence - Date.now() < 60000) await renovar();
  let r = await chamar(caminho, opcoes);
  if (r.status === 401) { await renovar(); r = await chamar(caminho, opcoes); }
  if (!r.ok) throw new Error(`nuvem ${r.status}`);
  return r;
}

export function sincronizar() {
  if (!temNuvem || !situacao.sessao || situacao.precisaEntrar) return Promise.resolve();
  if (rodando) { repetir = true; return rodando; }
  rodando = (async () => {
    situacao.enviando = true;
    let mudou = false;
    try {
      mudou = await meuAcesso();
      if (ativo()) do { repetir = false; await enviar(); mudou = (await receber()) || mudou; } while (repetir);
      situacao.erro = null;
    } catch (e) {
      situacao.erro = e.name === 'TypeError' || e.name === 'AbortError' ? 'internet' : e.message;
    } finally { situacao.enviando = false; rodando = null; avisar(mudou); }
  })();
  return rodando;
}

const subir = (lote) => comSessao('/rest/v1/lancamentos?on_conflict=id', { method: 'POST',
  // Código repetido é ignorado pela nuvem: reenviar nunca duplica.
  headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
  body: JSON.stringify(lote.map(({ id, tipo, dados, criado_em }) => ({ id, tipo, dados, criado_em })), (_, v) => (typeof v === 'string' && v.toWellFormed ? v.toWellFormed() : v)) });

async function marcar(lista, enviado) {
  const certos = lista.map((l) => ({ ...l, enviado }));
  await gravar((s) => certos.forEach((l) => s.put(l)));
  certos.forEach((l) => lancamentos.set(l.id, l));
}

async function enviar() {
  // Na ordem em que foram feitos: a nuvem recusa um cancelamento que chegue antes da venda.
  const fila = ordenar([...lancamentos.values()].filter((l) => !l.enviado));
  for (let i = 0; i < fila.length; i += 50) {
    const lote = fila.slice(i, i + 50);
    try { await subir(lote); await marcar(lote, 1); } catch (e) {
      if (e.message !== 'nuvem 403') throw e;
      // Um item sem permissão não pode travar os outros.
      for (const l of lote) {
        try { await subir([l]); await marcar([l], 1); } catch (x) {
          if (x.message !== 'nuvem 403') throw x;
          await marcar([l], 2);
        }
      }
    }
  }
}

async function receber() {
  let mudou = false;
  for (;;) {
    const r = await comSessao(`/rest/v1/lancamentos?select=id,tipo,dados,autor,criado_em,seq&seq=gt.${ultimoSeq}&order=seq.asc&limit=500`);
    const lista = await r.json();
    if (!lista.length) return mudou;
    const novos = lista.map(({ seq, ...l }) => ({ ...l, criado_em: new Date(l.criado_em).toISOString(), enviado: 1 }));
    const seq = lista[lista.length - 1].seq;
    await gravar((s, m) => { novos.forEach((l) => s.put(l)); m.put(seq, 'seq'); });
    novos.forEach((l) => { if (!lancamentos.has(l.id)) mudou = true; lancamentos.set(l.id, l); });
    ultimoSeq = seq;
  }
}
