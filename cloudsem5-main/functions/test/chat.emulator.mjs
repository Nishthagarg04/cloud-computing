import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp as adminApp } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, collection, getDocs, query, where } from 'firebase/firestore';

const projectId = process.env.GCLOUD_PROJECT;
if (!projectId?.startsWith('demo-') || !process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) throw Error('Disposable emulators required');
const server = adminApp({ projectId }), db = adminFirestore(server), apps = [];
let checks = 0;
const equal = (a,b) => { assert.deepEqual(a,b); checks++; };
async function denied(promise, code = 'permission-denied') {
  await assert.rejects(promise, error => error.code === code || error.code === `functions/${code}`); checks++;
}
async function user(admin = false) {
  const app = initializeApp({ projectId, apiKey:'demo-key' }, randomUUID()); apps.push(app);
  const auth = getAuth(app); connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings:true });
  const { user } = await createUserWithEmailAndPassword(auth, `${randomUUID()}@example.test`, randomUUID());
  if (admin) { await adminAuth(server).setCustomUserClaims(user.uid,{admin:true}); await user.getIdToken(true); }
  const fs = getFirestore(app), [host,port] = process.env.FIRESTORE_EMULATOR_HOST.split(':'); connectFirestoreEmulator(fs,host,Number(port));
  const fn = getFunctions(app); connectFunctionsEmulator(fn,'127.0.0.1',5001);
  return { uid:user.uid, fs, call:(name,data) => httpsCallable(fn,name)(data) };
}
try {
  const owner = await user(), finder = await user(), stranger = await user(), admin = await user(true);
  const lostItemId = randomUUID(), foundItemId = randomUUID(), matchId = randomUUID();
  const item = { category:'Accessories', itemName:'Rubees watch', brand:'Rubees',color:'black',keywords:['watch'],status:'active' };
  await db.doc(`lostItems/${lostItemId}`).set({...item,id:lostItemId,ownerId:owner.uid});
  await db.doc(`foundItems/${foundItemId}`).set({...item,id:foundItemId,finderId:finder.uid});
  await db.doc(`matches/${matchId}`).set({id:matchId,lostItemId,foundItemId,status:'pending'});
  const { data:{claimId} } = await owner.call('submitClaim',{foundItemId,matchId,proofText:'Receipt and engraved serial available',proofImageUrls:[]});
  equal((await db.doc(`conversations/${claimId}`).get()).exists,false);
  await denied(owner.call('getChatContact',{claimId}));
  await admin.call('reviewItemClaim',{claimId,status:'approved',verification:{identityChecked:true,ownershipChecked:true,note:'Checked college identity and engraved serial against receipt.'}});
  const path = `conversations/${claimId}`;
  equal((await db.doc(path).get()).get('participantIds'),[owner.uid,finder.uid]);
  for (const participant of [owner,finder]) equal((await getDoc(doc(participant.fs,path))).exists(),true);
  for (const outsider of [stranger,admin]) {
    await denied(getDoc(doc(outsider.fs,path)));
    await denied(outsider.call('getChatContact',{claimId}));
    await denied(outsider.call('sendChatMessage',{claimId,messageId:randomUUID(),text:'Intrusion'}));
  }
  equal((await getDocs(query(collection(owner.fs,'conversations'),where('participantIds','array-contains',owner.uid)))).size,1);
  await denied(getDocs(collection(owner.fs,'conversations')));
  await denied(setDoc(doc(owner.fs,path),{closed:false}));
  await denied(setDoc(doc(owner.fs,`${path}/messages/forged`),{text:'forged'}));
  await denied(setDoc(doc(owner.fs,`privateContacts/${owner.uid}`),{phone:'+919876543210'}));
  equal((await finder.call('getChatContact',{claimId})).data.phone,null);
  await denied(owner.call('saveContactPreferences',{phone:'',sharePhone:true}),'invalid-argument');
  await denied(owner.call('saveContactPreferences',{phone:'123',sharePhone:true}),'invalid-argument');
  await owner.call('saveContactPreferences',{phone:'+919876543210',sharePhone:true});
  equal((await finder.call('getChatContact',{claimId})).data.phone,'+919876543210');
  equal((await getDoc(doc(owner.fs,`privateContacts/${owner.uid}`))).get('sharePhone'),true);
  for (const outsider of [finder,stranger,admin]) await denied(getDoc(doc(outsider.fs,`privateContacts/${owner.uid}`)));
  await owner.call('saveContactPreferences',{phone:'+919876543210',sharePhone:false});
  equal((await finder.call('getChatContact',{claimId})).data.phone,null);
  const message = {claimId,messageId:randomUUID(),text:'Meet at reception',senderId:stranger.uid};
  await owner.call('sendChatMessage',message);
  await owner.call('sendChatMessage',message);
  equal((await db.collection(`${path}/messages`).get()).size,1);
  equal((await getDoc(doc(finder.fs,`${path}/messages/${message.messageId}`))).get('senderId'),owner.uid);
  await denied(owner.call('sendChatMessage',{...message,text:'Changed'}),'already-exists');
  await finder.call('sendChatMessage',{claimId,messageId:randomUUID(),text:'Yes, tomorrow'});
  for (const outsider of [stranger,admin]) await denied(getDocs(collection(outsider.fs,`${path}/messages`)));
  await denied(owner.call('sendChatMessage',{...message,text:' '}),'invalid-argument');
  await denied(owner.call('sendChatMessage',{...message,text:'a'.repeat(2001)}),'invalid-argument');
  // Existing approved claims can be backfilled without duplicating history.
  await db.doc(path).delete();
  await finder.call('syncMyConversations',{});
  equal((await db.doc(path).get()).get('closed'),false);
  await owner.call('syncMyConversations',{});
  equal((await db.collection(`${path}/messages`).get()).size,2);
  await admin.call('confirmItemReturn',{claimId});
  equal((await db.doc(path).get()).get('closed'),true);
  await denied(owner.call('sendChatMessage',{claimId,messageId:randomUUID(),text:'After return'}),'failed-precondition');
  await denied(finder.call('getChatContact',{claimId}),'failed-precondition');
  equal((await getDocs(collection(owner.fs,`${path}/messages`))).size,2);
  await db.doc(path).delete();
  await owner.call('syncMyConversations',{});
  equal((await db.doc(path).get()).get('closed'),true);
  console.log(`Private chat: ${checks} assertions passed.`);
} finally { await Promise.all(apps.map(deleteApp)); }
