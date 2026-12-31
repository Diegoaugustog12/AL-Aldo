// Guarda o app no celular para abrir sem internet. A VERSAO é trocada por "npm run versao".
const VERSAO = '55bfea7bca7f';
const ARQUIVOS = ['./', 'aldo/', 'livia/', 'equipe/', 'equipe/manifest.webmanifest', 'aldo/manifest.webmanifest', 'livia/manifest.webmanifest',
  'app/estilo.css', 'app/telas.js', 'app/banco.js', 'app/equipe.js', 'app/nucleo.js', 'app/comum.js', 'app/sitio.js', 'app/compras.js', 'app/analise.js', 'app/prazo.js', 'app/valer.js', 'app/encomendas.js', 'app/tarefas.js', 'app/fala.js', 'app/voz.js', 'app/vacinas.js', 'app/ficha.js', 'app/biblioteca.js', 'app/dose.js', 'app/grupos.js', 'app/mensagem.js', 'app/dia.js', 'app/assistente.js', 'app/link.js', 'app/polimento.js', 'app/config.js', 'app/icones.js', 'app/marca.js', 'app/promo.js', 'app/cadastro.js', 'app/rebanho.js', 'app/perfil.js', 'app/pessoas.js', 'app/segurar.js', 'app/repetir.js', 'app/custo.js', 'app/custoConta.js', 'app/receitaConta.js', 'app/insumos.js', 'app/avisos.js', 'app/lerPedido.js', 'app/exemplo.js',
  'icones/al-192.png'];
const CAIXA = `sitio-app-${VERSAO}`;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CAIXA);
  await c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('sitio-app-') && n !== CAIXA) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Dados da nuvem nunca passam pela cópia guardada.
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => (await (await caches.open(CAIXA)).match(e.request, { ignoreSearch: true })) || fetch(e.request))());
});

self.addEventListener('push', (e) => {
  const d = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification(d.titulo || 'Lembrete', { body: d.texto || '', tag: d.marca, icon: 'icones/al-192.png' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [aberta] = await self.clients.matchAll({ type: 'window' });
    await (aberta ? aberta.focus() : self.clients.openWindow('aldo/'));
  })());
});
