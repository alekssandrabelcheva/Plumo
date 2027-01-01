import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import App from './App';

// Development only: hide Expo's Fast Refresh badge (the lightning bolt) in the browser.
if (__DEV__ && Platform.OS === 'web') {
  const style = document.createElement('style');
  style.textContent = '.__expo_fast_refresh { display: none !important; }';
  document.head.appendChild(style);
}

registerRootComponent(App);
