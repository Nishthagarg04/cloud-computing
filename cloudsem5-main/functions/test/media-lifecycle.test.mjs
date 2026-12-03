import test from 'node:test';
import assert from 'node:assert/strict';
import { referencedImageUrls, orphanCandidate } from '../../scripts/media-lifecycle.mjs';
test('cleanup retains every report and proof reference, including archived reports',()=>{
 const refs=referencedImageUrls([{status:'archived',imageUrl:'saved'},{proofImageUrls:['proof']}]);
 const asset={status:'ready',imageUrl:'saved',createdAt:{toMillis:()=>0}};
 assert.equal(orphanCandidate(asset,refs,86400001),false);
 assert.equal(orphanCandidate({...asset,imageUrl:'proof'},refs,86400001),false);
 assert.equal(orphanCandidate({...asset,imageUrl:'orphan'},refs,86400001),true);
 assert.equal(orphanCandidate({...asset,imageUrl:'orphan'},refs,1000),false);
 for(const status of ['uploading','uncertain','deleting','deleted']) assert.equal(orphanCandidate({...asset,imageUrl:'orphan',status},refs,86400001),false);
});
