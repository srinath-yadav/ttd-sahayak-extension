// Developer details shown in the Contact and Support screens.
// Change these in one place.

export const DEVELOPER_NAME = 'Srinath Yadav';
export const CONTACT_EMAIL = 'ttdsahayak@gmail.com';
export const GITHUB_REPO = 'https://github.com/srinath-yadav/ttd-sahayak-extension';
export const LINKEDIN = 'https://www.linkedin.com/in/vayalpatisrinathyadav';

// UPI support: put your UPI ID here (e.g. 'srinath@okaxis').
// Save the QR from your UPI app (Paytm → Profile → "Receive Money / My QR" → Download) as assets/upi-qr.png
export const UPI_ID = 'ttdsahayak@ptyes';
export const UPI_QR_IMAGE = '../../assets/upi-qr.png';

// Link shared in WhatsApp messages and used by "Rate us".
// After publishing, set STORE_URL to your Chrome Web Store page — "Rate us" only appears once it's set.
export const STORE_URL = '';
export const SHARE_URL = STORE_URL; // no link in shared messages until the extension is published

// Festivals are read automatically from TTD's monthly list on news.tirumala.org.
// These are only EXTRA dates (e.g. announced in a booking update before the monthly list is out).
// Source: TTD portal update on Vaikunta Dwara Darshanam (Dec 2026). Safe to leave empty.
export const FESTIVALS = [
  { date: '2026-12-20', name: 'Vaikunta Ekadasi' },
  { date: '2026-12-21', name: 'Vaikunta Dwadasi' }
];
