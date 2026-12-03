import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeImage, uploadReportImage, uploadImageToProvider, nextUploadLimit } from '../lib/images.js';
const image = 'data:image/png;base64,iVBORw0KGgo=';
test('image validation rejects malformed, spoofed and oversized input', () => {
  for (const value of [null, '', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,aGVsbG8=', 'x'.repeat(4194405)]) {
    assert.throws(() => decodeImage(value), { code: 'invalid-argument' });
  }
  assert.equal(decodeImage(image).mime, 'image/png');
});
test('upload requires authentication and handles provider outcomes without leaking credentials', async () => {
  await assert.rejects(uploadReportImage.run({ data: { image } }), { code: 'unauthenticated' });
  process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
  const originalFetch = globalThis.fetch;
  const request = { auth: { uid: 'student', token: {} }, data: { image } };
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://api.cloudinary.com/v1_1/test-cloud/image/upload');
      assert.equal(options.body.get('overwrite'), 'false');
      assert.match(options.body.get('public_id'), /^college-reports\//);
      return new Response(JSON.stringify({secure_url: 'https://res.cloudinary.com/test-cloud/image/upload/v1/photo.png'}));
    };
    assert.match((await uploadImageToProvider(decodeImage(image).bytes, 'image/png', 'test-cloud', 'test-key', 'test-secret', 'college-reports/test')).imageUrl, /^https:/);
    globalThis.fetch = async () => new Response(JSON.stringify({error: 'secret provider detail'}), {status: 500});
    await assert.rejects(uploadImageToProvider(decodeImage(image).bytes, 'image/png', 'test-cloud', 'test-key', 'test-secret', 'college-reports/test'), error => error.code === 'unavailable' && !error.message.includes('secret'));
    globalThis.fetch = async () => new Response(JSON.stringify({secure_url: 'https://unexpected.example/image.png'}));
    await assert.rejects(uploadImageToProvider(decodeImage(image).bytes, 'image/png', 'test-cloud', 'test-key', 'test-secret', 'college-reports/test'), {code: 'unavailable'});
  } finally { globalThis.fetch = originalFetch; }
});

test('upload quota enforces cooldown and daily attempt limit, then resets', () => {
 const now = 86400000 * 100 + 20000;
 assert.deepEqual(nextUploadLimit(undefined, now), { day:100,count:1,lastAt:now });
 assert.throws(()=>nextUploadLimit({day:100,count:1,lastAt:now},now+9999),{code:'resource-exhausted'});
 assert.throws(()=>nextUploadLimit({day:100,count:20,lastAt:0},now),{code:'resource-exhausted'});
 assert.equal(nextUploadLimit({day:99,count:20,lastAt:0},now).count,1);
});
