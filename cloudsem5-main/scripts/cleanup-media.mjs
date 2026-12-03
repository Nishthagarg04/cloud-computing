// Read-only by default. Destructive mode accepts ONE explicit asset ID and
// blocks application writes during the reference check and provider deletion.
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { referencedImageUrls, orphanCandidate } from './media-lifecycle.mjs';
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const projectId = process.env.GCLOUD_PROJECT;
if (!projectId) throw Error('Set GCLOUD_PROJECT explicitly. Use approved credentials for production.');
const assetId = process.argv[2];
if (assetId && !/^[a-f0-9-]{36}$/.test(assetId)) throw Error('Pass one asset UUID, or omit for dry run.');
initializeApp({projectId}); const db = getFirestore(), lock = db.doc('mediaMaintenance/current');
const operationId = randomUUID();
if (assetId) {
  for (const key of ['CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET','CLOUDINARY_CLOUD_NAME']) if (!process.env[key]) throw Error(`Missing ${key}`);
  await db.runTransaction(async tx => {
    if ((await tx.get(lock)).get('locked')) throw Error('Maintenance already locked. Reconcile the recorded operation before retrying.');
    tx.set(lock,{locked:true,operationId,assetId,startedAt:FieldValue.serverTimestamp()});
  });
}
// Deliberately retain lock on unexpected failure: a timed-out deletion may have succeeded.
const records = (await Promise.all(['lostItems','foundItems','claims'].map(c=>db.collection(c).get()))).flatMap(s=>s.docs.map(d=>d.data()));
const references = referencedImageUrls(records);
if (!assetId) {
  const assets = await db.collection('imageAssets').get();
  console.log(JSON.stringify({mode:'dry-run',candidateIds:assets.docs.filter(d=>orphanCandidate(d.data(),references,Date.now())).map(d=>d.id)}));
} else {
  const ref=db.doc(`imageAssets/${assetId}`), asset=(await ref.get()).data();
  if (!asset || !orphanCandidate(asset,references,Date.now()) || asset.cloud !== process.env.CLOUDINARY_CLOUD_NAME || asset.publicId !== `college-reports/${assetId}`) {
    await lock.update({locked:false}); throw Error('Asset is referenced, recent, uncertain, or does not belong to this configured cloud. Nothing deleted.');
  }
  await ref.update({status:'deleting',operationId});
  const timestamp=Math.floor(Date.now()/1000), publicId=asset.publicId;
  const signature=createHash('sha1').update(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest('hex');
  const body=new URLSearchParams({public_id:publicId,timestamp:String(timestamp),invalidate:'true',api_key:process.env.CLOUDINARY_API_KEY,signature});
  const response=await fetch(`https://api.cloudinary.com/v1_1/${asset.cloud}/image/destroy`,{method:'POST',body,signal:AbortSignal.timeout(45000)});
  const result=await response.json();
  if (!response.ok || !['ok','not found'].includes(result.result)) throw Error('Deletion not confirmed; maintenance remains locked for reconciliation.');
  const batch=db.batch();batch.update(ref,{status:'deleted',deletedAt:FieldValue.serverTimestamp()});batch.update(lock,{locked:false,completedAt:FieldValue.serverTimestamp()});await batch.commit();
  console.log('One unreferenced asset deleted; maintenance unlocked.');
}
