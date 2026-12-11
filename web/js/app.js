import { appVersion, initUpdates, applyUpdate, checkForUpdates } from './updates.js';

const $ = (id) => document.getElementById(id);

$('version').textContent = appVersion();

initUpdates((version) => {
  $('update-version').textContent = version;
  $('update').hidden = false;
});
$('update-btn').addEventListener('click', applyUpdate);

const messages = {
  available: 'En ny versjon er tilgjengelig.',
  latest: 'Du har nyeste versjon.',
  offline: 'Fikk ikke kontakt. Sjekk internett.',
  unsupported: 'Oppdateringer virker bare i Android-appen.',
};
$('check').addEventListener('click', async () => {
  $('status').textContent = 'Sjekker…';
  $('status').textContent = messages[await checkForUpdates()];
});
