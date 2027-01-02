// The widget's quick ticks (plugins/widget-near-days.js) depend on the Swift file expo-widgets generates.
// This fails when an update changes that file, or when the plugins are listed the other way round.
import { createRequire } from 'module';
import { readFileSync } from 'fs';
import assert from 'assert';

const require = createRequire(import.meta.url);
const { nearDays } = require('../plugins/widget-near-days.js');
const source = readFileSync(require.resolve('expo-widgets/package.json').replace('package.json', 'plugin/build/ios/withWidgetSourceFiles.js'), 'utf8');
const LINE = 'StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name)) { entry in';
assert(source.includes(LINE), 'expo-widgets still generates the line that is replaced');

const out = nearDays(`struct PlumoToday: Widget {\n${LINE}\n}`);
assert(out.includes('provider: NearDaysProvider(all: WidgetsTimelineProvider(name: name))'), 'the widget uses the near days');
assert(out.includes('struct NearDaysProvider: TimelineProvider'), 'the near days are added');
assert.equal(nearDays(out), out, 'twice changes nothing');
assert.throws(() => nearDays('something else'), /widget-near-days/, 'a changed file stops the build');

const names = require('../app.json').expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
assert(names.indexOf('./plugins/widget-near-days') >= 0 && names.indexOf('./plugins/widget-near-days') < names.indexOf('expo-widgets'), 'listed before expo-widgets');
console.log('widget near days: all passed');
