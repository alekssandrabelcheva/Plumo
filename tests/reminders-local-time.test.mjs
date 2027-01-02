// The build step that lets iPhone reminders follow the time zone (plugins/reminders-local-time.js), on the installed library.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { localTime, fileIn } = createRequire(import.meta.url)('../plugins/reminders-local-time.js');

const out = localTime(fs.readFileSync(fileIn(process.cwd()), 'utf8'));
const calendar = out.slice(out.indexOf('func dateComponentsFrom'), out.indexOf('struct TimeIntervalTriggerRecord'));
assert(calendar.includes('DateComponents()') && !/\.calendar\s*=/.test(calendar), 'no home time zone attached');
assert.equal(localTime(out), out, 'twice changes nothing');
assert.throws(() => localTime('something else'), /reminders-local-time/, 'a changed file stops the build');
console.log('reminders-local-time: ok');
