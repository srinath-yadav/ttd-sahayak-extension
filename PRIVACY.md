# TTD Sahayak — Privacy Policy

_Last updated: 1 December 2026 (v1.4 — ID scan, weather, offline mode)_

TTD Sahayak is an **unofficial** browser extension that helps pilgrims follow the crowd and booking news for Tirumala. It is not made by or affiliated with Tirumala Tirupati Devasthanams (TTD).

## What we collect

**Nothing.** TTD Sahayak does not collect, store on any server, sell or share any personal information. There are no accounts, no analytics and no tracking.

## What is stored on your device

The extension saves the following **only in your own browser** (Chrome's extension storage):

- **Booking helper details you choose to save** (optional): pilgrims' names, dates of birth, gender, photo-ID type and ID number, plus contact email, mobile number, gothram, address, city, state, country and pincode (mobile, gothram and address are optional). These are kept in `chrome.storage.local` on this computer only — they are **not** synced to your Google account, **not** sent to us, and are used only to fill TTD's pilgrim-details form when you press "Fill now". You can edit or delete them at any time on the Pilgrims page, and uninstalling the extension removes them.
- **Tickets you choose to save** (optional): booking number, darshan/seva name, date and time, reporting place and number of pilgrims — used only for your reminders. Pilgrim names from the booking are **not** saved. Kept in `chrome.storage.local` on this computer only.
- **Whether you're logged in to TTD**: a yes/no flag and the time it was seen, read from the TTD page header, used only for the release-day readiness check. No login details, cookies or passwords are ever read.
- **Backup files** are created only when you press "Export backup" and are saved where you choose. They contain your pilgrims' ID numbers, so keep them private.

- Your settings: language, theme, large-text mode, alert choices and thresholds, services you muted and words you chose to watch.
- Your packing-checklist ticks.
- A copy of public information it downloaded: TTD's daily darshan bulletin (up to 60 days, for the best-day planner), booking announcements, festival list, free SSD token status and today's weather at Tirumala — so the popup opens instantly and still works without a signal.
- Small bookkeeping values, e.g. which notifications were already shown and the install date.
- Whether each TTD source and the booking helper worked the last time (a yes/no, the time and a short error message) — used only if you press **Report a problem**.

Your settings may sync between your own Chrome browsers if you have Chrome Sync turned on. This is handled by Google Chrome, not by us.

You can remove all of this at any time by uninstalling the extension.

## Which websites the extension contacts

The extension only reads **public** pages and feeds from these sites:

| Site                     | What it reads                                                   |
| ------------------------ | --------------------------------------------------------------- |
| news.tirumala.org        | TTD's daily darshan bulletin and monthly festival announcements |
| ttdevasthanams.ap.gov.in | Public "Latest Updates" announcements on the TTD booking portal |
| www.tirumala.org         | Free Slotted Sarva Darshan (SSD) token status                   |
| api.open-meteo.com       | Today's weather at Tirumala (a fixed location, not yours)       |

It does not send any of your information to these sites, and it does not read your TTD account, bookings or any other page you visit.

## Booking helper on the TTD website

On ttdevasthanams.ap.gov.in, the extension looks at the **pilgrim-details form** only to recognise its fields (by their labels) and show the "Fill with TTD Sahayak" button. When you press **Fill now**, it types your saved details into that form in your own browser. It never submits the form, never presses Continue or Pay, and never reads or fills captcha, OTP, verification-code or password fields. Where TTD only accepts real typing, it copies one value at a time to your clipboard and you paste it yourself. Nothing is sent to the developer.

On other TTD pages it only **reads**: the slot calendar (to show the slot summary), your Booking History (to offer "Save to TTD Sahayak") and the page header (to see whether you're logged in). It never clicks, types or books anything there.

## Scanning an ID photo

On the Pilgrims page you can pick a photo of an Aadhaar, passport or Voter ID to fill in a pilgrim's details. The text is read **on your computer** by an OCR engine that ships inside the extension — the photo is **never uploaded, never saved** and is discarded as soon as it has been read. Only the details you then choose to save are kept, as described above. Always check the filled-in details before saving.

## Reporting a problem

**Report a problem** (on the Contact screen) opens your own email app with a pre-filled message: the extension version, your language, your browser version, and whether each TTD source and the booking helper worked last time. It contains **no** pilgrim names, ID numbers, contact details or tickets, and nothing is sent unless you send that email yourself.

## Links you open

Buttons such as **Share**, **Add to calendar**, **Contact**, **Support** and the travel links (APSRTC, IRCTC, Airports Authority of India) open WhatsApp, Google Calendar, your email app, your UPI app or those websites only when you click them. Whatever you send there is between you and those services.

The **Listen** card plays videos from SVBC (TTD's Sri Venkateswara Bhakthi Channel) on YouTube inside the extension, only after you press play. To do this it shows a small player page from the TTD Sahayak website (srinath-yadav.github.io), which loads YouTube's own player; YouTube may set its cookies and apply its own privacy policy while you listen. TTD Sahayak hosts no music, and nothing is loaded from YouTube until you press play.

## The mobile web app

The web app at srinath-yadav.github.io/ttd-sahayak-extension/app/ shows the same public TTD information on a phone. Phone browsers can't read TTD's websites directly, so a scheduled job on GitHub fetches TTD's public pages every 30 minutes and publishes the result as one file; the app reads that file from GitHub (raw.githubusercontent.com). Your language, theme and other choices are saved only in your phone's browser storage. The app has no account, no tracking and no analytics. It can show weather from Open-Meteo and play SVBC videos from YouTube when you press play, as described above.

**Ticket QR photos** you add are shrunk and saved only on that device (the extension's local storage, or the phone browser's storage for the web app). **Send to phone** shows a QR code containing your upcoming tickets' basics (ticket number, service, time, reporting place, number of pilgrims — no photos, no names). Scanning it opens the web app with that data in the link's # part, which browsers never send to any server; the web app asks before adding them.

On the phone, pilgrims you add on the web app's **Pilgrims** page are saved only in that phone's browser, like everything else there. **Quick copy** puts one detail at a time (for example a name or an ID number) on your phone's clipboard so you can paste it into TTD's app or website; it stays there until you copy something else, as with any copied text.

**TTD Fill (mobile Chrome)** is an optional bookmark (named "ttdfill") you create yourself. On TTD's website it loads TTD Sahayak's form helper (the same code as the extension) from the TTD Sahayak website into that page. When you tap "Bring my pilgrims", a TTD Sahayak tab opens for a moment, reads the pilgrims saved in your phone's browser and passes them **only to TTD's website in that same browser**, then closes. They are kept in that TTD tab's session storage on your phone so the form can be filled later in the same visit, and are cleared when you close the tab. Nothing is sent to any server, and the helper never presses Continue or Pay and never touches captcha or OTP.

## Support payments

The optional **Support** screen shows a UPI QR code and UPI ID. Payments go directly through your UPI app to the developer; the extension never sees or handles payment details. Support payments go to the developer, not to TTD.

## Contact

Questions about privacy: **ttdsahayak@gmail.com**
Issues and suggestions: https://github.com/srinath-yadav/ttd-sahayak-extension/issues
