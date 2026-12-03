import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBrowseReport, isActiveClaim, isActionableMatch } from './reportPresentation.js';
test('malformed legacy fields render and filter safely', () => {
  const item = normalizeBrowseReport({ itemName: {}, keywords: 42, locationLost: null, createdAt: {toMillis: 9}, imageUrl: 'javascript:bad' }, 'id');
  assert.equal(item.itemName, 'Unnamed item');
  assert.equal(item.locationLost.toLowerCase(), 'not provided');
  assert.deepEqual(item.keywords, []);
  assert.equal(item.createdAt.toMillis(), 0);
  assert.equal(item.imageUrl, null);
  assert.deepEqual(normalizeBrowseReport({keywords:['watch',null,42]},'id').keywords,['watch']);
});
test('dashboard counts actionable matches and unfinished claims only', () => {
  assert.equal(isActionableMatch({status:'pending'}),true);
  for (const status of ['verified','rejected','resolved']) assert.equal(isActionableMatch({status}),false);
  const matches = new Map([['done',{status:'resolved'}]]);
  assert.equal(isActiveClaim({status:'approved',matchId:'done'}, matches),false);
  assert.equal(isActiveClaim({status:'approved',returnedAt:{}}, matches),false);
  assert.equal(isActiveClaim({status:'rejected'}, matches),false);
  for(const status of ['pending','approved','more_proof_required']) assert.equal(isActiveClaim({status},matches),true);
});
