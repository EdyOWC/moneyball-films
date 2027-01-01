// Publishes this folder to moneyballfilms.netlify.app. Started by PUBLISH.cmd.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const SITE = '3545f0a0-ea31-41be-91bf-61176e56f85e';           // moneyballfilms
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
fs.mkdirSync('.netlify', { recursive: true });
fs.writeFileSync('.netlify/state.json', JSON.stringify({ siteId: SITE }));

const SAFE = /^[A-Za-z0-9._-]+$/;                              // nothing the Windows command line could misread
const cli = (args, quiet) => spawnSync(`npx -y netlify-cli@27 ${args}`, { shell: true, encoding: 'utf8', stdio: quiet ? ['inherit', 'pipe', 'pipe'] : 'inherit' });
const stop = (msg) => { console.log('\n  ' + msg + '\n'); process.exit(1); };

function ask(question) {
  return new Promise((done) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('  ' + question, (a) => {
      rl.close();
      process.stdout.write('\x1b[1A\x1b[2K\r  ' + question + '(hidden)\n');   // wipe it from the window once entered
      done(a.trim());
    });
  });
}

console.log('\n  MoneyBall Films: publishing v0.62 to moneyballfilms.netlify.app\n\n  1/3  Netlify sign-in (a browser page opens only if you are signed out)...\n');
if (cli('login').status !== 0) stop('Could not sign in to Netlify. Nothing was published.');

const listed = cli('env:list --json --context production', true);
let vars;
try { vars = JSON.parse(listed.stdout.slice(listed.stdout.indexOf('{'), listed.stdout.lastIndexOf('}') + 1)); } catch { stop('Could not read the site settings from Netlify. Nothing was published.\n' + (listed.stderr || '')); }

console.log('\n  2/3  Editor password');
if (!('EDITOR_PASSWORD' in vars) || process.argv.includes('--password')) {
  console.log('\n  The old password was visible in the page source, so it no longer works.\n  Choose a new one: 12 characters or more, using letters, digits, dot, dash or underscore.\n  You will see it while you type, and it disappears when you press Enter.\n  Write it down first: it cannot be read back later.\n');
  let p = '';
  for (;;) {
    p = await ask('New editor password: ');
    if (p.length < 12) { console.log('  Too short: at least 12 characters.'); continue; }
    if (!SAFE.test(p)) { console.log('  Only letters, digits, dot, dash and underscore, please.'); continue; }
    break;
  }
  if (cli(`env:set EDITOR_PASSWORD ${p} --context production --secret --force --site ${SITE}`, true).status !== 0) stop('Netlify did not accept the password. Nothing was published.');
  console.log('  Saved.');
} else console.log('  Already set. To change it later, run:  node publish.mjs --password');

console.log('\n  3/3  Uploading...\n');
if (cli(`deploy --prod --site ${SITE} --message "v0.62"`).status !== 0) stop('The upload failed. The site still shows its previous version.');
console.log('\n  Done. https://moneyballfilms.netlify.app\n  Sign in under EDITOR with the username AaronSorkin and your new password.\n');
