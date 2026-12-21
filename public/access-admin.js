const firebaseConfig = {"apiKey":"AIzaSyA-02xK3sbOY0JbUwELV7AfG3aQJG5ndR0","authDomain":"etempah-1742a.firebaseapp.com","projectId":"etempah-1742a","appId":"1:988868510657:web:e0a3d5d124276af1aaa540"};
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {collection, deleteDoc, doc, getDoc, getDocs, getFirestore, runTransaction, setDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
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

async function approve(uid, schoolId) {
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
    if (data?.status !== 'pending') throw Error('Permohonan ini sudah diproses.');
    if (!school.data()?.active) throw Error('Sekolah ini belum diaktifkan.');
    if (schoolId === 'sk-kuala-ketil' && data.schoolCode !== 'KBA0030') throw Error('Kod permohonan tidak sepadan dengan SK Kuala Ketil.');
    if (assignment.exists() && assignment.data().schoolId !== schoolId) throw Error('Akaun ini sudah dipadankan dengan sekolah lain.');
    if (!member.data()?.active) transaction.set(memberRef,{active:true,role:'teacher'});
    if (!assignment.exists()) transaction.set(assignmentRef,{
      schoolId, schoolCode:data.schoolCode, schoolName:schoolId === 'sk-kuala-ketil' ? 'SK Kuala Ketil' : data.schoolName
    });
    transaction.update(requestRef,{status:'approved'});
  });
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
}

async function refresh() {
  const account = auth.currentUser;
  const [requests, assignments, usage, invitations] = await Promise.all(
    ['schoolAccessRequests','schoolAssignments','schoolUsage','pilotTeacherEmails']
      .map(name => getDocs(collection(db,name)))
  );
  if (account !== auth.currentUser) return;

  const requestList = get('requests');
  requestList.replaceChildren();
  if (requests.empty) add(requestList,'p','Belum ada permohonan.');
  for (const request of requests.docs) {
    const data = request.data();
    const row = add(requestList,'div','');
    row.className = 'record';
    add(row,'h3',data.schoolCode + ' · ' + data.schoolName);
    add(row,'p',data.email || 'UID: ' + request.id);
    if (data.status !== 'pending') {
      add(row,'p','Diluluskan');
      continue;
    }
    const label = add(row,'label','ID dalaman sekolah yang akan diberi akses');
    const input = add(label,'input','');
    input.placeholder = 'ID dalam koleksi schools';
    input.value = data.schoolCode === 'KBA0030' ? 'sk-kuala-ketil' : '';
    action(row,'Luluskan Akses',async () => {
      await approve(request.id,input.value.trim());
      message('Akses sekolah diluluskan.');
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
  const byUid = new Map(usage.docs.map(record => [record.id,record.data()]));
  for (const assignment of assignments.docs) {
    byUid.set(assignment.id,{...assignment.data(),...byUid.get(assignment.id)});
  }
  if (!byUid.size) add(usageList,'p','Belum ada rekod pengguna aktif.');
  const format = new Intl.DateTimeFormat('ms-MY',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kuala_Lumpur'});
  for (const [uid, data] of byUid) {
    const row = add(usageList,'div','');
    row.className = 'record';
    add(row,'strong',data.email || uid);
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
get('adminLogout').addEventListener('click',() => signOut(auth).catch(report));
onAuthStateChanged(auth,async account => {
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
    if (account === auth.currentUser) get('adminContent').hidden = false;
  } catch (error) { if (account === auth.currentUser) report(error); }
});
