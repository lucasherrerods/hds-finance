// Só recebe as notificações. De propósito, não guarda páginas nem dados para uso sem internet:
// dados financeiros não ficam no aparelho, e o site nunca abre numa versão antiga.

self.addEventListener('push', (evento) => {
  const aviso = evento.data?.json() ?? {}
  // O iPhone cancela a inscrição de quem recebe um push e não mostra nada: por isso há sempre um texto.
  evento.waitUntil(
    self.registration.showNotification(aviso.titulo ?? 'hds finance', {
      body: aviso.texto ?? 'Há uma novidade na sua conta.',
      icon: '/icone-192.png',
      data: { pagina: aviso.pagina ?? '/painel' },
    }),
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  evento.waitUntil(abrir(new URL(evento.notification.data.pagina, self.location.origin).href))
})

async function abrir(endereco) {
  const [aberta] = await self.clients.matchAll({ type: 'window' })
  if (!aberta) return self.clients.openWindow(endereco)
  await aberta.focus()
  return aberta.navigate(endereco)
}
