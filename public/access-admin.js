const firebaseConfig = {"apiKey":"AIzaSyA-02xK3sbOY0JbUwELV7AfG3aQJG5ndR0","authDomain":"etempah-1742a.firebaseapp.com","projectId":"etempah-1742a","appId":"1:988868510657:web:e0a3d5d124276af1aaa540","messagingSenderId":"988868510657"};
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {collection, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, runTransaction, setDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let adminPush;
const provider = new GoogleAuthProvider();
provider.setCustomParameters({prompt:'select_account'});
const get = id => document.getElementById(id);
const message = text => { get('adminNotice').textContent = text; };
const report = error => {
  message(error.code === 'permission-denied' ? 'Tindakan ini memerlukan akses pentadbir.' : (error.message || 'Tindakan gagal.'));
};
const add = (parent, tag, text) => {
  const item = document.createElement(tag);
  item.textContent = text;
  parent.append(item);
  return item;
};

async function approve(uid, schoolId, appointAdmin = false, expectedAdmin) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(schoolId)) throw Error('Masukkan ID dalaman sekolah yang sah.');
  await runTransaction(db, async transaction => {
    const requestRef = doc(db,'schoolAccessRequests',uid);
    const schoolRef = doc(db,'schools',schoolId);
    const memberRef = doc(db,'schools',schoolId,'members',uid);
    const assignmentRef = doc(db,'schoolAssignments',uid);
    const [request, school, member, assignment] = await Promise.all([
      transaction.get(requestRef), transaction.get(schoolRef),
      transaction.get(memberRef), transaction.get(assignmentRef)
    ]);
    const data = request.data();
    if (!data || (!appointAdmin && data.status !== 'pending') ||
        (appointAdmin && !['pending','approved'].includes(data.status))) {
      throw Error('Permohonan ini tidak lagi boleh diproses.');
    }
    if (!school.data()?.active) throw Error('Sekolah ini belum diaktifkan.');
    if (schoolId === 'sk-kuala-ketil' && data.schoolCode !== 'KBA0030') throw Error('Kod permohonan tidak sepadan dengan SK Kuala Ketil.');
    if (assignment.exists() && assignment.data().schoolId !== schoolId) throw Error('Akaun ini sudah dipadankan dengan sekolah lain.');
    if (appointAdmin) {
      if (school.data().adminUid !== expectedAdmin) throw Error('Pelantikan sekolah telah berubah. Muat semula halaman.');
      transaction.set(memberRef,{active:true,role:'admin'});
      transaction.update(schoolRef,{adminUid:uid});
    } else if (!member.data()?.active && member.data()?.role !== 'admin') {
      transaction.set(memberRef,{active:true,role:'teacher',...(data.fullName ? {fullName:data.fullName} : {})});
    }
    if (!assignment.exists()) transaction.set(assignmentRef,{
      schoolId, schoolCode:data.schoolCode, schoolName:schoolId === 'sk-kuala-ketil' ? 'SK Kuala Ketil' : data.schoolName,
      ...(data.email ? {email:data.email} : {}),
      ...(data.fullName && data.phone ? {fullName:data.fullName,phone:data.phone} : {})
    });
    if (data.status === 'pending') transaction.update(requestRef,{status:'approved'});
  });
}

async function resetAccess(uid, expectedEmail) {
  const account = auth.currentUser;
  if (!account || uid === account.uid) throw Error('Pilih akaun guru atau Admin Sekolah untuk direset.');
  await runTransaction(db,async transaction => {
    const refs = ['schoolAccessRequests','schoolAssignments','schoolUsage'].map(name => doc(db,name,uid));
    const [request,assignment,usage,systemRole] = await Promise.all([
      ...refs.map(ref => transaction.get(ref)),
      transaction.get(doc(db,'accessAdmins',uid))
    ]);
    if (systemRole.exists()) throw Error('Akaun ini mempunyai akses Admin Sistem.');
    if (![request,assignment,usage].some(entry => entry.exists())) throw Error('Rekod akses sudah dipadam.');
    const email = usage.data()?.email || assignment.data()?.email || request.data()?.email;
    if (expectedEmail && email !== expectedEmail) throw Error('Maklumat akaun telah berubah. Muat semula halaman.');
    const ids = new Set(['sk-kuala-ketil',assignment.data()?.schoolId,usage.data()?.schoolId].filter(Boolean));
    const schools = await Promise.all([...ids].map(id => transaction.get(doc(db,'schools',id))));
    for (const school of schools) {
      if (!school.exists()) continue;
      if (school.data().adminUid === uid) transaction.update(school.ref,{adminUid:deleteField()});
      transaction.delete(doc(school.ref,'members',uid));
      transaction.delete(doc(school.ref,'admissions',uid));
    }
    for (const ref of refs) transaction.delete(ref);
    if (email) {
      for (const key of new Set([email,email.toLowerCase()])) {
        transaction.delete(doc(db,'pilotTeacherEmails',key));
      }
    }
  });
}

function resetAction(row,uid,email) {
  if (uid === auth.currentUser?.uid) return;
  const button = action(row,'Reset Akses',async () => {
    const label = email || 'UID ' + uid;
    if (!window.confirm('Reset akses untuk ' + label +
      '? Permohonan, akses sekolah dan peranan Admin Sekolah akaun ini akan dipadam. ' +
      'Akaun Google dan tempahan sedia ada kekal.')) return;
    await resetAccess(uid,email);
    message('Akses ' + label + ' telah direset. Akaun boleh memohon semula.');
    await refresh();
  });
  button.classList.add('reset-access');
}

function action(parent,title,run) {
  const button = add(parent,'button',title);
  button.type = 'button';
  button.addEventListener('click',async () => {
    button.disabled = true;
    try { await run(); }
    catch (error) { report(error); }
    finally { button.disabled = false; }
  });
  return button;
}

function showAdminView(id) {
  for (const button of document.querySelectorAll('[data-admin-view]')) {
    const selected = button.dataset.adminView === id;
    get(button.dataset.adminView).hidden = !selected;
    if (selected) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
}
for (const button of document.querySelectorAll('[data-admin-view]')) {
  button.addEventListener('click',() => showAdminView(button.dataset.adminView));
}

function showContact(row,uid,{fullName,phone,email}) {
  add(row,'p',fullName || email || 'UID: ' + uid).className = 'contact-name';
  if (email && fullName) add(row,'p',email);
  if (phone && /^\+?[0-9]{8,15}$/.test(phone)) {
    const line = add(row,'p','Telefon: ');
    add(line,'a',phone).href = 'tel:' + phone;
  } else {
    add(row,'p','No. telefon belum direkodkan.').className = 'muted';
  }
}

async function readAppointment(schoolId) {
  try {
    const school = (await getDoc(doc(db,'schools',schoolId))).data();
    if (!school?.active) return {state:'inactive'};
    if (!school.adminUid) return {state:'vacant'};
    const member = (await getDoc(doc(db,'schools',schoolId,'members',school.adminUid))).data();
    return {uid:school.adminUid,state:member?.active && member.role === 'admin' ? 'active' : 'inactive'};
  } catch {
    return {state:'unknown'};
  }
}

function appointmentBadge(status,uid,appointment) {
  if (appointment?.state === 'active' && appointment.uid === uid) {
    return ['Admin Sekolah Aktif','appointed'];
  }
  if (status === 'pending') return ['Menunggu Kelulusan','pending'];
  if (status === 'approved') {
    if (appointment?.state === 'unknown') return ['Akses Diluluskan · Pelantikan Belum Disahkan','unverified'];
    if (appointment?.state === 'inactive' && appointment.uid === uid) return ['Pelantikan Tidak Aktif','unverified'];
    return ['Akses Diluluskan','approved'];
  }
  return ['Status Tidak Diketahui','unverified'];
}

let refreshVersion = 0;
async function refresh() {
  const version = ++refreshVersion;
  const account = auth.currentUser;
  const [requests, assignments, usage, invitations] = await Promise.all(
    ['schoolAccessRequests','schoolAssignments','schoolUsage','pilotTeacherEmails']
      .map(name => getDocs(collection(db,name)))
  );
  if (account !== auth.currentUser || version !== refreshVersion) return;

  get('pendingCount').textContent = requests.docs.filter(entry => entry.data().status === 'pending').length;
  get('directCount').textContent = invitations.size;
  const requested = new Map(requests.docs.map(entry => [entry.id,entry.data()]));
  const linked = new Map(assignments.docs.map(entry => [entry.id,entry.data()]));
  const activity = new Map(usage.docs.map(entry => [entry.id,entry.data()]));
  const schoolIdFor = request => {
    const stored = linked.get(request.id)?.schoolId;
    return stored || (request.data().schoolCode === 'KBA0030' ? 'sk-kuala-ketil' : '');
  };
  const schoolIds = new Set(requests.docs.map(schoolIdFor).filter(Boolean));
  const appointments = new Map(await Promise.all([...schoolIds].map(async id => [id,await readAppointment(id)])));
  if (account !== auth.currentUser || version !== refreshVersion) return;
  const requestList = get('requests');
  requestList.replaceChildren();
  if (requests.empty) add(requestList,'p','Belum ada permohonan.');
  for (const request of requests.docs) {
    const data = request.data();
    const row = add(requestList,'div','');
    row.id = 'request-' + request.id;
    row.className = 'record';
    const heading = add(row,'div','');
    heading.className = 'request-status-row';
    add(heading,'h3',data.schoolCode + ' · ' + data.schoolName);
    const schoolId = schoolIdFor(request);
    const appointment = appointments.get(schoolId);
    const [labelText,statusClass] = appointmentBadge(data.status,request.id,appointment);
    add(heading,'span',labelText).className = 'request-status-pill ' + statusClass;
    const assignment = linked.get(request.id);
    const email = activity.get(request.id)?.email || assignment?.email || data.email;
    showContact(row,request.id,{fullName:data.fullName || assignment?.fullName,
      phone:data.phone || assignment?.phone,email});
    resetAction(row,request.id,email);
    if (statusClass === 'appointed') {
      add(row,'p','Akaun ini ialah Admin Sekolah yang sedang bertugas.').className = 'appointment-note';
      continue;
    }
    if (!['pending','approved'].includes(data.status)) continue;
    const label = add(row,'label','ID dalaman sekolah yang akan diberi akses');
    const input = add(label,'input','');
    input.placeholder = 'ID dalam koleksi schools';
    input.value = schoolId;
    if (data.status === 'pending') action(row,'Luluskan Akses Guru',async () => {
      await approve(request.id,input.value.trim());
      message('Akses sekolah diluluskan.');
      await refresh();
    });
    action(row,'Lantik Admin Sekolah',async () => {
      const id = input.value.trim();
      if (!id) throw Error('Masukkan ID dalaman sekolah.');
      const school = (await getDoc(doc(db,'schools',id))).data();
      const transfer = school?.adminUid && school.adminUid !== request.id;
      const account = data.fullName ? data.fullName + (email ? ' (' + email + ')' : '') : email || request.id;
      const prompt = transfer
        ? 'Pindahkan tugas pengurusan kod jemputan sekolah ' + id + ' kepada ' + account + '?'
        : 'Lantik ' + account + ' sebagai Admin Sekolah untuk ' + id + '?';
      if (!window.confirm(prompt)) return;
      await approve(request.id,id,true,school?.adminUid);
      message(account + ' sudah dilantik sebagai Admin Sekolah.');
      await refresh();
    });
  }

  const inviteList = get('invites');
  inviteList.replaceChildren();
  if (invitations.empty) add(inviteList,'p','Senarai akses terus masih kosong.');
  for (const invite of invitations.docs) {
    const row = add(inviteList,'div','');
    row.className = 'record actions';
    add(row,'span',invite.id);
    action(row,'Buang daripada senarai',async () => {
      await deleteDoc(invite.ref);
      message('E-mel dikeluarkan daripada senarai. Akses yang sudah diaktifkan kekal.');
      await refresh();
    });
  }

  const usageList = get('usage');
  usageList.replaceChildren();
  const byUid = new Map(activity);
  for (const assignment of assignments.docs) {
    byUid.set(assignment.id,{...assignment.data(),...byUid.get(assignment.id)});
  }
  get('registeredCount').textContent = byUid.size;
  if (!byUid.size) add(usageList,'p','Belum ada rekod pengguna aktif.');
  const format = new Intl.DateTimeFormat('ms-MY',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kuala_Lumpur'});
  for (const [uid, data] of byUid) {
    const row = add(usageList,'div','');
    row.className = 'record';
    const request = requested.get(uid);
    const email = data.email || request?.email;
    showContact(row,uid,{fullName:data.fullName || request?.fullName,phone:data.phone || request?.phone,email});
    resetAction(row,uid,email);
    const name = data.fullName || request?.fullName;
    if (name && data.schoolId) action(row,'Selaraskan Nama Guru',async () => {
      const ref = doc(db,'schools',data.schoolId,'members',uid);
      const saved = await runTransaction(db,async transaction => {
        const member = (await transaction.get(ref)).data();
        if (member?.role !== 'teacher' || !member.active || member.fullName) return false;
        transaction.update(ref,{fullName:name});
        return true;
      });
      message(saved ? 'Nama guru diselaraskan.' : 'Nama sudah diselaraskan atau akaun ini bukan guru aktif.');
    });
    add(row,'p',(data.schoolName || data.schoolId) + ' · ' +
      (data.lastOpenedAt ? 'Jadual terakhir dibuka ' + format.format(data.lastOpenedAt.toDate()) : 'Aktiviti belum direkodkan'));
  }
}

get('inviteForm').addEventListener('submit',async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const email = new FormData(form).get('email').trim().toLowerCase();
    const invitation = doc(db,'pilotTeacherEmails',email);
    if (!(await getDoc(invitation)).exists()) await setDoc(invitation,{});
    form.reset();
    message('E-mel ditambah ke senarai akses terus.');
    await refresh();
  } catch (error) { report(error); }
  finally { button.disabled = false; }
});
get('adminLogin').addEventListener('click',() => signInWithPopup(auth,provider).catch(report));
get('adminLogout').addEventListener('click',async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await adminPush?.forgetAccount(auth.currentUser);
    await signOut(auth);
    location.replace('index.html');
  } catch {
    message('Log keluar belum selesai. Semak sambungan dan cuba lagi.');
    button.disabled = false;
  }
});
onAuthStateChanged(auth,async account => {
  get('adminIdentity').textContent = account?.email || '';
  get('adminIdentity').hidden = !account;
  showAdminView('requestsPanel');
  get('adminLogin').disabled = false;
  get('adminLogin').hidden = Boolean(account);
  get('adminLogout').hidden = !account;
  get('adminContent').hidden = true;
  message('');
  if (!account) return;
  try {
    const role = await getDoc(doc(db,'accessAdmins',account.uid));
    if (account !== auth.currentUser) return;
    if (!role.exists()) {
      message('Akaun ini belum diberi akses pentadbir eTempah.');
      return;
    }
    await refresh();
    if (account === auth.currentUser) {
      get('adminContent').hidden = false;
      import('./admin-push.js').then(({connectAdminPush}) => {
        if (account !== auth.currentUser) return;
        adminPush ||= connectAdminPush(app,db,auth);
        return adminPush.show(account);
      }).catch(() => { get('pushStatus').textContent = 'Modul notifikasi gagal dimuatkan.'; });
      const requestId = new URLSearchParams(location.search).get('request');
      const target = requestId && document.getElementById('request-' + requestId);
      if (target) {
        showAdminView('requestsPanel');
        target.tabIndex = -1;
        target.focus();
      }
    }
  } catch (error) { if (account === auth.currentUser) report(error); }
});



