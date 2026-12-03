import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp as adminApp } from 'firebase-admin/app';
import { getAuth as adminAuth } from 'firebase-admin/auth';
import { getFirestore as adminFirestore } from 'firebase-admin/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { serverTimestamp, updateDoc, getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, collection, getDocs, query, where } from 'firebase/firestore';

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
  return { uid:user.uid, auth, fs, call:(name,data) => httpsCallable(fn,name)(data) };
}
try {
  const first = await user(true), second = await user(), outsider = await user();
  await denied(outsider.call('setAdministrator',{uid:outsider.uid,isAdmin:true}));
  await denied(first.call('setAdministrator',{uid:first.uid,isAdmin:false}),'failed-precondition');
  await first.call('setAdministrator',{uid:second.uid,isAdmin:true});
  await second.auth.currentUser.getIdToken(true);
  equal((await db.doc(`adminAccess/${second.uid}`).get()).get('active'),true);
  const staleToken = await second.auth.currentUser.getIdToken();
  await first.call('setAdministrator',{uid:second.uid,isAdmin:false});
  equal((await db.doc(`adminAccess/${second.uid}`).get()).get('active'),false);
  equal((await adminAuth(server).getUser(second.uid)).customClaims.admin,undefined);
  // Cached token still says admin, but both callable and Firestore access must fail.
  equal(JSON.parse(Buffer.from(staleToken.split('.')[1],'base64url')).admin,true);
  await denied(second.call('setAdministrator',{uid:outsider.uid,isAdmin:true}));
  await denied(getDocs(collection(second.fs,'users')));
  const claimId = randomUUID();
  await db.doc(`claims/${claimId}`).set({status:'pending',reviewMode:'admin',claimantId:outsider.uid});
  await denied(second.call('reviewItemClaim',{claimId,status:'rejected',rejectionReason:'Revoked reviewer must be rejected'}));

  await denied(setDoc(doc(outsider.fs,`adminAccess/${outsider.uid}`),{active:true}));
  await denied(setDoc(doc(first.fs,`adminAccess/${second.uid}`),{active:true}));
  const logs = await db.collection('adminLogs').where('action','==','ADMIN_ROLE_CHANGED').get();
  equal(logs.docs.filter(d=>d.get('targetId')===second.uid).length,2);
  await first.call('setAdministrator',{uid:second.uid,isAdmin:true});
  await second.auth.currentUser.getIdToken(true);
  const results = await Promise.allSettled([
    first.call('setAdministrator',{uid:second.uid,isAdmin:false}),
    second.call('setAdministrator',{uid:first.uid,isAdmin:false}),
  ]);
  equal(results.filter(r=>r.status==='fulfilled').length,1);
  const survivors = await Promise.all([first,second].map(async u => {
    const a=await adminAuth(server).getUser(u.uid), access=await db.doc(`adminAccess/${u.uid}`).get();
    return !a.disabled && a.customClaims?.admin === true && (!access.exists || access.get('active')===true);
  }));
  equal(survivors.filter(Boolean).length,1);
  const survivor=survivors[0]?first:second;
  await denied(survivor.call('setAdministrator',{uid:survivor.uid,isAdmin:false}),'failed-precondition');
  console.log(`Admin roles: ${checks} assertions passed.`);
} finally { await Promise.all(apps.map(deleteApp)); }
