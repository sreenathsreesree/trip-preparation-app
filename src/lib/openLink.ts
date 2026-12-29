import { Linking } from 'react-native';

import { showMessage } from './confirm';

/** Opens a web link in the phone's browser (or the app that handles it), and says so when nothing can open it. */
export async function openLink(url: string): Promise<boolean> {
  const target = url.trim();
  // Links can come from saved notes or other members of a shared trip: only ordinary web links are opened.
  if (!/^https?:\/\/[^\s]+$/i.test(target)) {
    showMessage('This link can’t be opened', 'It isn’t a web address that starts with https://.');
    return false;
  }
  try {
    await Linking.openURL(target);
    return true;
  } catch {
    showMessage('Could not open the link', 'No app on this phone could open it. Check that a browser is installed.');
    return false;
  }
}
