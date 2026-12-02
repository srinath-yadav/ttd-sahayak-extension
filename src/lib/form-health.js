// Is TTD's pilgrim form still readable by the booking helper? Shared by the content script
// (loaded as a classic script, so no import/export) and the unit tests.
// If a page clearly IS the pilgrim-details form but we recognise almost none of its fields,
// TTD probably changed it — tell the pilgrim to fill it by hand instead of failing silently.

globalThis.TTDSahayakFormHealth = {
  looksLikePilgrimForm(pageText) {
    return /pilgrim\s*details|devotee\s*details|pilgrim\s*information|add\s*pilgrims?|enter\s*pilgrim/i.test(
      String(pageText ?? '').slice(0, 20000)
    );
  },
  // inputs: visible text inputs/selects on the page; contactFound / rows: what scanForm recognised
  formUnreadable({ pageText, inputs, contactFound, rows }) {
    return this.looksLikePilgrimForm(pageText) && inputs >= 4 && contactFound < 3 && rows === 0;
  }
};
