import { generateSigningKeypair } from '../src/lib/store';

const { privateKeyBase64, publicKeyPem } = generateSigningKeypair();

console.log('# Ed25519 key pair for snapshot signing.');
console.log('# Put the private key in the web + scanner environment (keep it secret):');
console.log(`MITNC_SIGNING_KEY=${privateKeyBase64}`);
console.log('# Publish the public key so /about shows it (safe to share):');
console.log(`MITNC_PUBLIC_KEY=${publicKeyPem.replace(/\n/g, '\\n').trim()}`);
