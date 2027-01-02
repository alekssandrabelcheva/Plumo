// Makes reminders ring at the clock time where the person is, also after a flight.
// expo-notifications ties each planned reminder to the time zone the phone was in when it was planned, so an
// 8:00 reminder from Sofia would ring at 1:00 in New York until Plumo is opened there. Without a calendar
// attached, iOS uses the phone's own time zone. It edits the library's iOS file in node_modules, so it runs again
// after every `npm install` + prebuild, and does nothing when the edit is already there.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const FROM = '    dateComponents.calendar = Calendar.init(identifier: .iso8601)\n';
const TO = '    // Plumo: no calendar here, so iOS uses the time zone the phone is in (plugins/reminders-local-time.js)\n';

function localTime(swift) {
  if (swift.includes(TO)) return swift;
  if (swift.split(FROM).length !== 2) throw new Error('reminders-local-time: expo-notifications changed how it plans reminders. Update plugins/reminders-local-time.js.');
  return swift.replace(FROM, TO);
}

const fileIn = (root) => path.join(
  path.dirname(require.resolve('expo-notifications/package.json', { paths: [root] })),
  'ios/ExpoNotifications/Notifications/TriggerRecords.swift',
);

module.exports = (config) => withDangerousMod(config, ['ios', (c) => {
  const file = fileIn(c.modRequest.projectRoot);
  const was = fs.readFileSync(file, 'utf8');
  const now = localTime(was);
  if (now !== was) fs.writeFileSync(file, now);
  return c;
}]);
module.exports.localTime = localTime;
module.exports.fileIn = fileIn;
