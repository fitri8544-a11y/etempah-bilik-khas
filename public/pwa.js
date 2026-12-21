'use strict';

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load',() => {
    navigator.serviceWorker.register('sw.js').catch(error =>
      console.warn('Service worker eTempah gagal didaftarkan.',error)
    );
  });
}

const installPanel = document.getElementById('pwaInstall');
if (installPanel) {
  const installButton = document.getElementById('pwaInstallButton');
  const installedApp = window.matchMedia('(display-mode: standalone)');
  let promptEvent;
  function showInstallPanel() {
    installPanel.hidden = installedApp.matches || navigator.standalone === true;
  }
  showInstallPanel();
  installedApp.addEventListener?.('change',showInstallPanel);
  window.addEventListener('beforeinstallprompt',event => {
    event.preventDefault();
    promptEvent = event;
    installButton.hidden = false;
  });
  installButton.addEventListener('click',async () => {
    if (!promptEvent) return;
    const event = promptEvent;
    promptEvent = undefined;
    installButton.hidden = true;
    try {
      await event.prompt();
    } catch {
      installPanel.open = true;
    }
  });
  window.addEventListener('appinstalled',() => {
    promptEvent = undefined;
    installButton.hidden = true;
    installPanel.hidden = true;
  });
}
