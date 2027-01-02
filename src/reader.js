// Screen readers (VoiceOver, TalkBack): is one on, and reading a message aloud.
import { AccessibilityInfo, Platform } from 'react-native';

let on = false;
// (React Native Web always answers yes here, so the web preview keeps the normal timing.)
if (Platform.OS !== 'web') {
  AccessibilityInfo.isScreenReaderEnabled().then((v) => { on = !!v; }).catch(() => {});
  AccessibilityInfo.addEventListener('screenReaderChanged', (v) => { on = !!v; });
}
export const readerOn = () => on;

// iPhone has no live regions, so new messages are spoken from here. Android and the web use the live region.
export function announce(text) {
  if (Platform.OS === 'ios' && on && text) AccessibilityInfo.announceForAccessibility(String(text));
}
