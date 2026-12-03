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
  return { uid:user.uid, fs, call:(name,data) => httpsCallable(fn,name)(data) };
}
try {
  const owner = await user(), finder = await user(), stranger = await user(), admin = await user(true);
  const verification = {identityChecked:true,ownershipChecked:true,note:'Checked college identity and receipt against engraved serial.'};
  async function pair(mode = 'finder') {
    const lostItemId=randomUUID(), foundItemId=randomUUID(), matchId=randomUUID();
    const item={category:'Accessories',itemName:'Rubees watch',description:'watch',brand:'Rubees',color:'black',keywords:['watch'],imageUrl:null,status:'active',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
    await setDoc(doc(owner.fs,`lostItems/${lostItemId}`),{...item,id:lostItemId,ownerId:owner.uid,dateLost:'2026-12-01',locationLost:'Library',reviewMode:mode});
    await setDoc(doc(finder.fs,`foundItems/${foundItemId}`),{...item,id:foundItemId,finderId:finder.uid,dateFound:'2026-12-01',locationFound:'Library'});
    await denied(updateDoc(doc(owner.fs,`lostItems/${lostItemId}`),{reviewMode:'admin',updatedAt:serverTimestamp()}));
    await db.doc(`matches/${matchId}`).set({id:matchId,foundItemId,lostItemId,status:'pending'});
    const {data:{claimId}}=await owner.call('submitClaim',{matchId,foundItemId,proofText:'Receipt with serial number',proofImageUrls:[],reviewMode:'admin',finderId:stranger.uid});
    equal((await db.doc(`claims/${claimId}`).get()).get('reviewMode'),mode);
    equal((await db.doc(`claims/${claimId}`).get()).get('finderId'),finder.uid);
    return {claimId,lostItemId,foundItemId};
  }
  const p=await pair();
  equal((await getDocs(query(collection(finder.fs,'claims'),where('foundItemId','==',p.foundItemId)))).size,1);
  for (const actor of [owner,stranger,admin]) await denied(actor.call('reviewItemClaim',{claimId:p.claimId,status:'approved',verification}));
  await denied(finder.call('reviewItemClaim',{claimId:p.claimId,status:'approved'}),'invalid-argument');
  await finder.call('reviewItemClaim',{claimId:p.claimId,status:'more_proof_required'});
  await updateDoc(doc(owner.fs,`claims/${p.claimId}`),{proofText:'New receipt serial 12345',status:'pending',reviewedBy:null,reviewedAt:null,rejectionReason:null,updatedAt:serverTimestamp()});
  await denied(updateDoc(doc(owner.fs,`claims/${p.claimId}`),{reviewMode:'admin',updatedAt:serverTimestamp()}));
  await finder.call('reviewItemClaim',{claimId:p.claimId,status:'approved',verification});
  equal((await db.doc(`conversations/${p.claimId}`).get()).get('closed'),false);
  for (const actor of [owner,stranger,admin]) await denied(actor.call('confirmItemReturn',{claimId:p.claimId}));
  await finder.call('confirmItemReturn',{claimId:p.claimId});
  equal((await db.doc(`lostItems/${p.lostItemId}`).get()).get('status'),'returned');
  equal((await db.doc(`conversations/${p.claimId}`).get()).get('closed'),true);
  await denied(owner.call('reportClaimDispute',{claimId:p.claimId,reason:'Dispute after already completed return'}),'failed-precondition');
  const q=await pair();
  await finder.call('reviewItemClaim',{claimId:q.claimId,status:'rejected',rejectionReason:'Evidence does not identify item'});
  await denied(stranger.call('reportClaimDispute',{claimId:q.claimId,reason:'An outsider must not escalate this claim'}));
  await denied(admin.call('reportClaimDispute',{claimId:q.claimId,reason:'An admin must not self authorize intervention'}));
  await owner.call('reportClaimDispute',{claimId:q.claimId,reason:'Finder rejected the serial despite matching receipt'});
  equal((await db.doc(`claims/${q.claimId}`).get()).get('status'),'pending');
  await denied(finder.call('reviewItemClaim',{claimId:q.claimId,status:'approved',verification}));
  await admin.call('reviewItemClaim',{claimId:q.claimId,status:'approved',verification});
  await denied(finder.call('confirmItemReturn',{claimId:q.claimId}));
  await admin.call('confirmItemReturn',{claimId:q.claimId});
  equal((await db.doc(`foundItems/${q.foundItemId}`).get()).get('status'),'returned');
  // Approved disputes reopen atomically, block finder decisions and allow admin resolution.
  const disputed = await pair();
  await finder.call('reviewItemClaim',{claimId:disputed.claimId,status:'approved',verification});
  await owner.call('reportClaimDispute',{claimId:disputed.claimId,reason:'The approved ownership evidence is now disputed'});
  equal((await db.doc(`claims/${disputed.claimId}`).get()).get('status'),'pending');
  equal((await db.doc(`lostItems/${disputed.lostItemId}`).get()).get('status'),'active');
  equal((await db.doc(`foundItems/${disputed.foundItemId}`).get()).get('status'),'active');
  equal((await db.doc(`conversations/${disputed.claimId}`).get()).get('closed'),true);
  await denied(finder.call('reviewItemClaim',{claimId:disputed.claimId,status:'approved',verification}));
  await denied(admin.call('confirmItemReturn',{claimId:disputed.claimId}),'failed-precondition');
  await denied(owner.call('getChatContact',{claimId:disputed.claimId}),'failed-precondition');
  await admin.call('reviewItemClaim',{claimId:disputed.claimId,status:'more_proof_required'});
  await updateDoc(doc(owner.fs,`claims/${disputed.claimId}`),{proofText:'Additional independent receipt evidence',status:'pending',reviewedBy:null,reviewedAt:null,rejectionReason:null,updatedAt:serverTimestamp()});
  await admin.call('reviewItemClaim',{claimId:disputed.claimId,status:'approved',verification});
  equal((await db.doc(`conversations/${disputed.claimId}`).get()).get('closed'),false);
  // Retrying the original dispute must not revoke a subsequent admin decision.
  await owner.call('reportClaimDispute',{claimId:disputed.claimId,reason:'The approved ownership evidence is now disputed'});
  equal((await db.doc(`claims/${disputed.claimId}`).get()).get('status'),'approved');
  await admin.call('confirmItemReturn',{claimId:disputed.claimId});
  equal((await db.doc(`foundItems/${disputed.foundItemId}`).get()).get('status'),'returned');
  const rejectedApproval = await pair();
  await finder.call('reviewItemClaim',{claimId:rejectedApproval.claimId,status:'approved',verification});
  await finder.call('reportClaimDispute',{claimId:rejectedApproval.claimId,reason:'Receipt supplied after approval does not match'});
  await admin.call('reviewItemClaim',{claimId:rejectedApproval.claimId,status:'rejected',rejectionReason:'Independent evidence failed verification'});
  equal((await db.doc(`claims/${rejectedApproval.claimId}`).get()).get('status'),'rejected');
  equal((await db.doc(`foundItems/${rejectedApproval.foundItemId}`).get()).get('status'),'active');
  const bad=randomUUID();
  await denied(setDoc(doc(owner.fs,`lostItems/${bad}`),{id:bad,ownerId:owner.uid,reviewMode:'bypass'}));
  console.log(`Finder review: ${checks} assertions passed.`);
} finally { await Promise.all(apps.map(deleteApp)); }
