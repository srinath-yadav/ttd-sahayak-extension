// How the toolbar icon opens TTD Sahayak: as the side panel (default) or as the popup.
// Chrome only opens the side panel on icon click when the action has NO popup.

export const OPEN_MODES = ['popup', 'panel'];
export const POPUP_PAGE = 'src/popup/popup.html';

// → what to pass to chrome.action.setPopup / chrome.sidePanel.setPanelBehavior
export function actionConfig(openIn, hasSidePanel = true) {
  const panel = openIn === 'panel' && hasSidePanel; // older Chrome without side panels → popup
  return { popup: panel ? '' : POPUP_PAGE, openPanelOnActionClick: panel };
}

// A storage change that switched TTD Sahayak to open as the popup → an open side panel should close itself
export function switchedToPopup(changes, area) {
  if (area !== 'sync' || !changes?.settings) return false;
  const { oldValue, newValue } = changes.settings;
  return newValue?.openIn === 'popup' && oldValue?.openIn !== 'popup';
}
