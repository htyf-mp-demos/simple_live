/* Read-only package/source/privacy checks, plus durable count-only reports.
 * A barcode decoder must first decode the actual README image to argv[2].
 * Historical credential values stay internal and are never printed or saved.
 */
const fs = require('node:fs');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const ts = require('typescript');
const AdmZip = require('adm-zip');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const conf = JSON.parse(fs.readFileSync('dist-ios/app.json', 'utf8'));
const decoded = fs.readFileSync(process.argv[2], 'utf8').trim();
const payload = JSON.parse(new URL(decoded).searchParams.get('data'));
if (JSON.stringify(payload) !== JSON.stringify(conf)) throw Error('QR/config mismatch');
const readme = fs.readFileSync('README.md', 'utf8');
if (!readme.includes('(' + decoded + ')')) throw Error('README/QR mismatch');
const bytes = fs.readFileSync('dist-ios/dist.dgz'), zip = new AdmZip(bytes);
const bundle = zip.getEntry(`${conf.appid}_v${conf.version.replaceAll('.', '_')}.bundle`);
if (!bundle || bundle.getData().length < 100) throw Error('Missing business bundle');
if (hash(bytes) !== hash(fs.readFileSync('.htyf-migration/preview/dist.dgz')))
  throw Error('Preview/package mismatch');
const source = JSON.parse(fs.readFileSync('.htyf-migration/source-audit.json', 'utf8'));
const changed = Object.entries(source.files).filter(([path, expected]) => hash(fs.readFileSync('../' + path)) !== expected);
if (changed.length) throw Error('Original source baseline changed');

// Never expose this historical source: it contains removed embedded secrets.
const old = cp.execFileSync('git', ['show', 'HEAD:src/pages/home/core/api/bilibiliSite.ts'], { encoding: 'utf8' });
const ast = ts.createSourceFile('baseline.ts', old, ts.ScriptTarget.Latest, true);
let fields = [];
function visit(node) {
  if (ts.isStringLiteralLike(node) && /SESSDATA=/.test(node.text))
    fields.push(...node.text.split(';').map(part => {
      part = part.trim(); return part.slice(part.indexOf('=') + 1);
    }).filter(value => value.length >= 10));
  ts.forEachChild(node, visit);
}
visit(ast); fields = [...new Set(fields)];
if (fields.length !== 14) throw Error('Private baseline field count changed');
let matches = 0;
for (const entry of zip.getEntries()) if (!entry.isDirectory) {
  const data = entry.getData();
  matches += fields.filter(value => data.includes(Buffer.from(value))).length;
}
if (matches) throw Error('Package contains a removed credential');
const write = (name, data) => fs.writeFileSync('.htyf-migration/' + name, JSON.stringify(data, null, 2) + '\n');
const artifact = {
  appid: conf.appid, version: conf.version, rotate: conf.rotate,
  iosPackageSHA256: hash(bytes), previewMatches: true, shareQRDecoded: true,
  qrMatchesBuild: true, readmeLinkMatches: true, scope: 'iOS only',
  sourceUnchanged: true, sourceFilesChecked: Object.keys(source.files).length,
};
write('artifact-verification.json', artifact);
write('credential-scan.json', { version: conf.version, checkedCredentialFields: fields.length, credentialMatchesInBundle: matches });
const publicCheck = JSON.parse(fs.readFileSync('.htyf-migration/public-http-check.json','utf8'));
// A public comparison belongs to one exact local archive. Reusing an older
// comparison after the next build must never claim that candidate is deployed.
const comparedCurrent = publicCheck.localPackageSHA256 === hash(bytes) &&
  (!publicCheck.localVersion || publicCheck.localVersion === conf.version);
const publicVersionMatches = publicCheck.publicVersion === conf.version;
write('share-verification.json', {
  qr:'docs/assets/htyf-share-qr.png', decoded:true, configMatchesFinalBuild:true,
  readmeLinkMatches:true, appid:conf.appid, version:conf.version,
  publicManifestVersion:publicCheck.publicVersion, publicHTTP:publicCheck.manifestHTTP,
  candidateDeployed: comparedCurrent && publicVersionMatches && (publicCheck.packageMatchesLocal === true || publicCheck.publicContentEquivalentToLocal === true),
  archiveBytesMatch: publicCheck.publicPackageSHA256 ? publicCheck.publicPackageSHA256 === hash(bytes) : null,
  publicContentEquivalent: comparedCurrent ? publicCheck.publicContentEquivalentToLocal ?? null : !publicVersionMatches ? false : null,
  comparisonMatchesCurrentBuild: comparedCurrent,
  publicVersionMatches,
  uploadedByThisSession: false, deviceScan:'pending',
});
console.log(JSON.stringify({ version: conf.version, qrMatches:true, previewMatches:true, sourceFiles:artifact.sourceFilesChecked, privateMatches:matches, publicVersion:publicCheck.publicVersion }));
