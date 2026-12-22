const PROJECT_ID = 'etempah-1742a';
const SITE = 'https://etempah.web.app';
const DB_NAME = 'projects/' + PROJECT_ID + '/databases/(default)/documents';
const FIRESTORE = 'https://firestore.googleapis.com/v1/' + DB_NAME;
const FCM = 'https://fcm.googleapis.com/v1/projects/' + PROJECT_ID + '/messages:send';

function setupNotifications() {
  const config = PropertiesService.getScriptProperties();
  listPushDevices_();
  if (!config.getProperty('REQUEST_CURSOR')) {
    config.setProperty('REQUEST_CURSOR',JSON.stringify({at:new Date().toISOString()}));
  }
  const exists = ScriptApp.getProjectTriggers().some(trigger => trigger.getHandlerFunction() === 'sendNewRequests');
  if (!exists) ScriptApp.newTrigger('sendNewRequests').timeBased().everyMinutes(1).create();
}

function sendTestNotification() {
  const devices = getAuthorizedDevices_();
  if (!devices.length) throw Error('Aktifkan notifikasi pada telefon Admin Sistem dahulu.');
  for (const token of devices) sendPush_(token,'eTempah: Ujian Notifikasi','Ketik untuk membuka Admin Sistem.',SITE + '/admin.html','etempah-test','');
}

function sendNewRequests() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const config = PropertiesService.getScriptProperties();
    const saved = config.getProperty('REQUEST_CURSOR');
    if (!saved) throw Error('Jalankan setupNotifications dahulu.');
    const cursor = JSON.parse(saved);
    const devices = getAuthorizedDevices_();
    if (!devices.length) return;
    const query = {from:[{collectionId:'schoolAccessRequests'}],limit:30,
      orderBy:[{field:{fieldPath:'createdAt'},direction:'ASCENDING'},
        {field:{fieldPath:'__name__'},direction:'ASCENDING'}],
      startAt:{before:false,values:[{timestampValue:cursor.at}]}};
    if (cursor.name) query.startAt.values.push({referenceValue:cursor.name});
    const rows = fetchJson_(FIRESTORE + ':runQuery',{structuredQuery:query});
    for (const row of rows) {
      const record = row.document;
      if (!record) continue;
      const fields = record.fields;
      if (fields.status?.stringValue === 'pending') {
        const id = record.name.split('/').pop();
        const link = SITE + '/admin.html?request=' + encodeURIComponent(id);
        for (const token of devices) {
          sendPush_(token,'Permohonan Akses Baharu','Ketik untuk semak dan luluskan dalam eTempah.',link,'etempah-' + id,id);
        }
      }
      config.setProperty('REQUEST_CURSOR',JSON.stringify({at:fields.createdAt.timestampValue,name:record.name}));
    }
  } finally { lock.releaseLock(); }
}

function listPushDevices_() {
  const result = [];
  let page = '?pageSize=100';
  while (page) {
    const data = fetchJson_(FIRESTORE + '/adminPushDevices' + page);
    result.push(...(data.documents || []));
    page = data.nextPageToken ? '?pageSize=100&pageToken=' + encodeURIComponent(data.nextPageToken) : '';
  }
  return result;
}

function getAuthorizedDevices_() {
  const valid = new Map();
  const tokens = new Set();
  for (const record of listPushDevices_()) {
    const uid = record.fields.uid?.stringValue;
    const token = record.fields.token?.stringValue;
    if (!uid || !token) continue;
    if (!valid.has(uid)) {
      valid.set(uid,Boolean(fetchJson_(FIRESTORE + '/accessAdmins/' + encodeURIComponent(uid),undefined,true)));
    }
    if (valid.get(uid)) tokens.add(token);
  }
  return Array.from(tokens);
}

function sendPush_(token,title,body,link,tag,id) {
  fetchJson_(FCM,{message:{token,notification:{title,body},
    data:{requestId:id},webpush:{notification:{tag,icon:SITE + '/icons/etempah-192.png'},
      fcm_options:{link}}}},false,true);
}

function fetchJson_(url,body,missingOk=false,expiredOk=false) {
  const options = {headers:{Authorization:'Bearer ' + ScriptApp.getOAuthToken()},muteHttpExceptions:true};
  if (body !== undefined) {
    options.method = 'post';
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }
  const response = UrlFetchApp.fetch(url,options);
  const status = response.getResponseCode();
  const data = JSON.parse(response.getContentText());
  if (status >= 200 && status < 300) return data;
  if (missingOk && status === 404) return null;
  if (expiredOk && (data.error?.details || []).some(detail => detail.errorCode === 'UNREGISTERED')) return null;
  throw Error('Panggilan Google API gagal (HTTP ' + status + ', ' + (data.error?.status || 'UNKNOWN') + ').');
}
