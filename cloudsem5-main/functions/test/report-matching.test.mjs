import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreReports, compareReportImages } from '../lib/reportMatching.js';
const lost = { ownerId:'owner', itemName:'Rubees wristwatch', category:'Accessories', brand:'Rubees', color:'black', keywords:['watch','black'], locationLost:'Computer Lab' };
const found = { finderId:'finder', itemName:'Rubees watch', category:'Accessories', brand:'Rubees', color:'black', keywords:['black','watch'], locationFound:'Computer Lab' };
test('specific watch descriptions and wristwatch synonym match at 100',()=>assert.equal(scoreReports(lost,found).score,100));
test('self reports cannot match',()=>assert.equal(scoreReports(lost,{...found,finderId:'owner'}).score,0));
test('empty fields cannot create evidence',()=>assert.equal(scoreReports({},{}).score,0));
test('category and location alone do not match',()=>assert.equal(scoreReports({...lost,itemName:'',keywords:[]},{...found,itemName:'',keywords:[]}).score,0));
test('unrelated item and conflicting brand do not match',()=>{
 assert.equal(scoreReports(lost,{...found,itemName:'Rubees wallet',keywords:['wallet','black']}).score,0);
 assert.equal(scoreReports(lost,{...found,brand:'Titan'}).score,0);
});
test('names compensate for omitted keywords',()=>assert.ok(scoreReports({...lost,keywords:[]},{...found,keywords:[]}).score>=50));
test('token order, case and punctuation do not matter',()=>assert.equal(scoreReports({...lost,locationLost:'computer-lab'}, {...found,locationFound:'LAB computer'}).score,100));
test('similarity is symmetric and does not reward keyword stuffing',()=>{
 const broad={...found,keywords:['watch','black','phone','wallet','bag','bottle','keys','charger']};
 const a=scoreReports(lost,broad).score;
 const b=scoreReports({...broad,ownerId:'finder',locationLost:broad.locationFound},{...lost,finderId:'owner',locationFound:lost.locationLost}).score;
 assert.equal(a,b); assert.ok(a<100);
});

test('date chronology allows same day and later recovery, rejects earlier finds',()=>{
 assert.equal(scoreReports({...lost,dateLost:'2026-12-02'},{...found,dateFound:'2026-12-02'}).score,100);
 assert.equal(scoreReports({...lost,dateLost:'2020-01-01'},{...found,dateFound:'2026-12-02'}).score,100);
 assert.equal(scoreReports({...lost,dateLost:'2026-12-02'},{...found,dateFound:'2020-01-01'}).score,0);
 assert.equal(scoreReports({...lost,dateLost:'2026-12-02'},{...found,dateFound:'2026-12-01'}).score,0);
});
test('missing and invalid legacy dates safely retain descriptive evidence',()=>{
 for(const date of [undefined,null,42,'bad','2026-02-30']) assert.equal(scoreReports({...lost,dateLost:date},{...found,dateFound:'2026-01-01'}).score,100);
});

test('compareReportImages detects same URL, matching sha256, differing photos, and unavailable', () => {
 assert.equal(compareReportImages('https://img.example/a.jpg', 'https://img.example/a.jpg'), 'same');
 assert.equal(
  compareReportImages('https://img.example/a.jpg', 'https://img.example/b.jpg', 'abc123', 'abc123'),
  'same'
 );
 assert.equal(
  compareReportImages('https://img.example/a.jpg', 'https://img.example/b.jpg', 'abc123', 'def456'),
  'different'
 );
 assert.equal(compareReportImages('https://img.example/a.jpg', null), 'unavailable');
 assert.equal(compareReportImages(undefined, undefined), 'unavailable');
});

test('scoreReports awards +20 for same image and passes low text-overlap gate on same category + same image', () => {
 const baseLost = { category: 'electronics', itemName: 'Quantum Gizmo', description: 'alpha beta', locationLost: 'North', dateLost: '2026-01-01', imageUrl: 'https://img.example/a.jpg' };
 const baseFound = { category: 'electronics', itemName: 'Velvet Umbrella', description: 'gamma delta', locationFound: 'South', dateFound: '2026-01-01', imageUrl: 'https://img.example/b.jpg' };
 const diffRes = scoreReports(baseLost, baseFound, { lostImageSha256: 'h1', foundImageSha256: 'h2' });
 assert.equal(diffRes.imageMatch, 'different');
 assert.equal(diffRes.score, 0);

 const sameRes = scoreReports(baseLost, baseFound, { lostImageSha256: 'h1', foundImageSha256: 'h1' });
 assert.equal(sameRes.imageMatch, 'same');
 assert.equal(sameRes.score, 50);

 const partialTextLost = { category: 'electronics', itemName: 'Silver Laptop', description: 'Dell XPS', locationLost: 'Library', dateLost: '2026-01-01', imageUrl: 'https://img.example/x.jpg' };
 const partialTextFound = { category: 'electronics', itemName: 'Silver Laptop', description: 'Found near desk', locationFound: 'Cafeteria', dateFound: '2026-01-01', imageUrl: 'https://img.example/y.jpg' };
 const withoutSame = scoreReports(partialTextLost, partialTextFound, { lostImageSha256: 'h1', foundImageSha256: 'h2' });
 const withSame = scoreReports(partialTextLost, partialTextFound, { lostImageSha256: 'h1', foundImageSha256: 'h1' });
 assert.equal(withoutSame.imageMatch, 'different');
 assert.equal(withSame.imageMatch, 'same');
 assert.equal(withSame.score, Math.min(100, withoutSame.score + 20));
});
