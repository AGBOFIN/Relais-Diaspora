// Importé dans sw.js via workbox.importScripts (mode registerType
// 'prompt') : permet à virtual:pwa-register de déclencher
// self.skipWaiting() quand l'utilisateur accepte la mise à jour.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})
