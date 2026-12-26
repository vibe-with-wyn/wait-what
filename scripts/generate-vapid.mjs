import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function toBase64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function generateVapidKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });

  const pubJwk = publicKey.export({ format: 'jwk' });
  const privJwk = privateKey.export({ format: 'jwk' });

  // Uncompressed EC point: 0x04 || x (32 bytes) || y (32 bytes)
  const x = Buffer.from(pubJwk.x, 'base64url');
  const y = Buffer.from(pubJwk.y, 'base64url');
  const rawPublic = Buffer.concat([Buffer.from([0x04]), x, y]);
  const rawPrivate = Buffer.from(privJwk.d, 'base64url');

  return {
    publicKey: toBase64Url(rawPublic),
    privateKey: toBase64Url(rawPrivate),
  };
}

const keys = generateVapidKeys();
const sessionSecret = crypto.randomBytes(32).toString('hex');
const ingestSecret = crypto.randomBytes(24).toString('hex');

if (process.argv.includes('--write-dev-vars')) {
  const devVarsPath = path.resolve(process.cwd(), '.dev.vars');
  if (fs.existsSync(devVarsPath)) {
    console.log('.dev.vars already exists. Printing fresh VAPID keys below without overwriting.');
  } else {
    const content = [
      'APP_PIN=1234',
      `SESSION_SECRET=${sessionSecret}`,
      'GEMINI_API_KEY=',
      `VAPID_PUBLIC_KEY=${keys.publicKey}`,
      `VAPID_PRIVATE_KEY=${keys.privateKey}`,
      'VAPID_SUBJECT=mailto:waitwhat@localhost',
      `INGEST_SECRET=${ingestSecret}`,
      '',
    ].join('\n');
    fs.writeFileSync(devVarsPath, content, 'utf8');
    console.log('Created .dev.vars with local VAPID keys, SESSION_SECRET, INGEST_SECRET, and default APP_PIN=1234.');
  }
}

console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
