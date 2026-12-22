import {getMessaging,getToken,isSupported,onMessage} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js';
import {deleteDoc,doc,serverTimestamp,setDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

// Paste the public Web Push certificate key from Firebase here.
const vapidKey = 'BAP9GXGf3kOgZzwU2u2r0AaJNPqAbHNtusFjjJpsEQQD-eydFwhuqzEkb1DeCtoV39zB7r0HTwoj9rdoeBaZtn8';

export function connectAdminPush(app,db,auth) {
  const status = document.getElementById('pushStatus');
  const enable = document.getElementById('enablePush');
  const disable = document.getElementById('disablePush');
  const storageKey = 'etempah-admin-push-device';
  const refFor = (uid,id) => doc(db,'adminPushDevices',uid + '_' + id);
  let enabledFor;
  let busy = false;
  let listening = false;
  function listen() {
    if (listening) return;
    listening = true;
    onMessage(getMessaging(app),message => {
      if (enabledFor !== auth.currentUser?.uid) return;
      const id = message.data?.requestId;
      if (!id) { status.textContent = 'Notifikasi ujian diterima.'; return; }
      const link = document.createElement('a');
      link.href = '/admin.html?request=' + encodeURIComponent(id);
      link.textContent = 'Semak permohonan baharu';
      status.replaceChildren(link);
    });
  }
  function render(account = auth.currentUser) {
    enable.disabled = busy || !account || !vapidKey || enabledFor === account.uid;
    disable.disabled = busy || !account || enabledFor !== account.uid;
  }
  function forgetAccount(account) {
    if (!account) return;
    enabledFor = undefined;
    try {
      const id = localStorage.getItem(storageKey);
      if (id) return deleteDoc(refFor(account.uid,id));
    } finally { render(); }
  }
  enable.addEventListener('click',async () => {
    const account = auth.currentUser;
    if (!account || busy) return;
    busy = true;
    render();
    try {
      if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        throw Error('Pada iPhone, pasang eTempah pada skrin utama dan buka daripada ikon.');
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw Error('Benarkan notifikasi untuk eTempah dalam tetapan peranti.');
      if (!(await isSupported())) throw Error('Pelayar ini belum menyokong notifikasi eTempah.');
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js',
        {scope:'/firebase-cloud-messaging-push-scope/'});
      if (!registration.active) {
        const worker = registration.installing || registration.waiting;
        await new Promise((resolve,reject) => {
          const check = () => {
            if (worker?.state === 'activated') resolve();
            else if (!worker || worker.state === 'redundant') reject(Error('Service worker notifikasi gagal diaktifkan.'));
          };
          worker?.addEventListener('statechange',check);
          check();
        });
      }
      const token = await getToken(getMessaging(app),{vapidKey,serviceWorkerRegistration:registration});
      if (!token || auth.currentUser !== account) throw Error('Log masuk semula dan cuba lagi.');
      const id = localStorage.getItem(storageKey) || crypto.randomUUID();
      localStorage.setItem(storageKey,id);
      await setDoc(refFor(account.uid,id),{uid:account.uid,token,updatedAt:serverTimestamp()});
      enabledFor = account.uid;
      listen();
      status.textContent = 'Notifikasi diaktifkan pada peranti ini.';
    } catch (error) {
      status.textContent = error.code ? 'Notifikasi gagal diaktifkan. Semak kebenaran dan konfigurasi Firebase.' : error.message;
    } finally { busy = false; render(); }
  });
  disable.addEventListener('click',async () => {
    if (busy) return;
    busy = true;
    render();
    try {
      await forgetAccount(auth.currentUser);
      status.textContent = 'Notifikasi dinyahaktifkan pada peranti ini.';
    } catch {
      enabledFor = auth.currentUser?.uid;
      status.textContent = 'Notifikasi gagal dinyahaktifkan. Cuba lagi.';
    } finally { busy = false; render(); }
  });
  return {
    async show(account) {
      enabledFor = undefined;
      status.textContent = vapidKey ? '' : 'Kunci Web Push projek belum disediakan.';
      render(account);
      try {
        const id = localStorage.getItem(storageKey);
        if (id) {
          const {getDoc} = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');
          const snapshot = await getDoc(refFor(account.uid,id));
          if (auth.currentUser !== account) return;
          if (snapshot.exists()) {
            enabledFor = account.uid;
      listen();
            status.textContent = 'Notifikasi aktif pada peranti ini.';
          }
        }
      } catch {
        status.textContent = 'Status notifikasi belum dapat disemak.';
      }
      render(account);
    },
    forgetAccount
  };
}


