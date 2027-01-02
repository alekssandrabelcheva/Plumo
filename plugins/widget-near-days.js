// Makes a tick on the home screen widget quick.
// Plumo prepares two weeks for the widget, and expo-widgets redraws every prepared day on each tick.
// This hands iOS only today and the next two days; the rest stays stored, and iOS is asked to come back
// each midnight for the next ones. It edits the widget file that expo-widgets generates, so in app.json
// it must be listed before expo-widgets (the one listed first runs last).
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const NEAR = 3;
const FROM = 'provider: WidgetsTimelineProvider(name: name)';
const TO = 'provider: NearDaysProvider(all: WidgetsTimelineProvider(name: name))';
const SWIFT = `

// From plugins/widget-near-days.js
struct NearDaysProvider: TimelineProvider {
  let all: WidgetsTimelineProvider

  // The entry for now and the ones right after it. Each keeps its place in the stored list, which ticks need.
  static func near(_ entries: [WidgetsTimelineEntry], now: Date = Date()) -> [WidgetsTimelineEntry] {
    let first = entries.lastIndex { $0.date <= now } ?? 0
    return Array(entries.dropFirst(first).prefix(${NEAR}))
  }

  func placeholder(in context: Context) -> WidgetsTimelineEntry {
    all.placeholder(in: context)
  }

  func getSnapshot(in context: Context, completion: @escaping @Sendable (WidgetsTimelineEntry) -> Void) {
    getTimeline(in: context) { timeline in
      if let entry = timeline.entries.first { completion(entry) } else { all.getSnapshot(in: context, completion: completion) }
    }
  }

  func getTimeline(in context: Context, completion: @escaping @Sendable (Timeline<WidgetsTimelineEntry>) -> Void) {
    all.getTimeline(in: context) { timeline in
      let near = NearDaysProvider.near(timeline.entries)
      // Ask again when the next day starts: two more days are ready by then, in case iOS comes late.
      completion(Timeline(entries: near, policy: near.count > 1 ? .after(near[1].date) : .never))
    }
  }
}
`;

function nearDays(swift) {
  if (swift.includes('NearDaysProvider')) return swift;
  if (swift.split(FROM).length !== 2) throw new Error('widget-near-days: expo-widgets now generates a different widget file. Update plugins/widget-near-days.js.');
  return swift.replace(FROM, TO) + SWIFT;
}

module.exports = (config) => withDangerousMod(config, ['ios', (c) => {
  const file = path.join(c.modRequest.platformProjectRoot, 'ExpoWidgetsTarget', 'PlumoToday.swift');
  fs.writeFileSync(file, nearDays(fs.readFileSync(file, 'utf8')));
  return c;
}]);
module.exports.nearDays = nearDays;
