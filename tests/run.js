/** Portão de não-regressão: sintaxe, lógica e interface, em paralelo. `npm test` */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '..');
const testData = fs.mkdtempSync(path.join(os.tmpdir(), 'clevenrec-ui-'));
const env = { ...process.env, CLEVENREC_TEST_DATA: testData };
delete env.ELECTRON_RUN_AS_NODE;
const sources = ['main', 'crash-guard', 'transfer-meter', 'preload', 'renderer', 'remote-server', 'media-server', 'device-paths'];
const steps = [
  ...sources.map((name) => [`sintaxe ${name}.js`, process.execPath, ['--check', `${name}.js`]]),
  ['lógica e servidores', process.execPath, ['--test', 'tests/unit.test.js']],
  ['interface', require('electron'), ['tests/ui/boot.js']],
];

function run([name, command, args]) {
  return new Promise((resolve) => {
    let output = '';
    const child = spawn(command, args, { cwd: root, env, timeout: 90000 });
    child.stdout.on('data', (d) => { output += d; });
    child.stderr.on('data', (d) => { output += d; });
    child.on('error', (err) => resolve({ name, ok: false, output: err.message }));
    child.on('close', (code) => resolve({ name, ok: code === 0, output }));
  });
}

Promise.all(steps.map(run)).then((results) => {
  results.forEach(({ name, ok, output }) => console.log(`${ok ? 'OK   ' : 'FALHA'} ${name}${ok ? '' : `\n${output}`}`));
  try {
    fs.rmSync(testData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (err) {
    console.log(`Aviso: ficou a pasta temporária ${testData} (${err.code})`);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `${failed} FALHA(S)` : 'SEM REGRESSÃO');
  process.exit(failed ? 1 : 0);
});
