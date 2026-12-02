// TTD-run temples near Tirupati — ONLY what tirumala.org states (checked 2 Dec 2026).
// km: distance from Tirupati as TTD writes it (null = "in Tirupati" / not stated)
// hours: opening hours as TTD lists them (null = not stated; we never guess)
// note: an extra fact from the same page (i18n key), src: the tirumala.org page it came from
// ttd: false — popular with pilgrims but not run by TTD; shown with name + map only

const SRC = 'https://www.tirumala.org/';
export const TEMPLES = [
  {
    key: 'tmp_govindaraja',
    town: true,
    hours: '5:00 AM – 9:00 PM',
    src: `${SRC}TemplesAtTirupathi.aspx`,
    query: 'Sri Govindaraja Swamy Temple, Tirupati'
  },
  {
    key: 'tmp_kodandarama',
    town: true,
    hours: '5:00 AM – 9:00 PM',
    src: `${SRC}MoreTemples.aspx`,
    query: 'Sri Kodandarama Swamy Temple, Tirupati'
  },
  { key: 'tmp_kapila', town: true, src: `${SRC}TemplesAtTirupathi.aspx`, query: 'Kapila Theertham, Tirupati' },
  {
    key: 'tmp_padmavathi',
    note: 'tmp_no_phones',
    src: `${SRC}PatAtThiruchanoorSevas.aspx`,
    query: 'Sri Padmavathi Ammavari Temple, Tiruchanur'
  },
  {
    key: 'tmp_mangapuram',
    km: 12,
    note: 'tmp_seva_advance',
    src: `${SRC}MoreTemples.aspx`,
    query: 'Srinivasa Mangapuram Temple'
  },
  {
    key: 'tmp_appalayagunta',
    km: 16,
    hours: '5:45 AM – 8:00 PM',
    src: `${SRC}TemplesAtTiruchanoor.aspx`,
    query: 'Prasanna Venkateswara Swamy Temple, Appalayagunta'
  },
  {
    key: 'tmp_nagari',
    km: 51,
    hours: '5:30 AM – 12:30 PM, 4:00 – 8:30 PM',
    src: `${SRC}MoreTemples.aspx`,
    query: 'Kariya Manikya Swamy Temple, Nagari'
  },
  {
    key: 'tmp_narayanavanam',
    km: 60,
    hours: '5:30 AM – 8:30 PM',
    src: `${SRC}MoreTemples.aspx`,
    query: 'Kalyana Venkateswara Swamy Temple, Narayanavanam'
  },
  {
    key: 'tmp_nagalapuram',
    km: 70,
    hours: '5:30 AM – 8:30 PM',
    src: `${SRC}MoreTemples.aspx`,
    query: 'Vedanarayana Swamy Temple, Nagalapuram'
  },
  // Not run by TTD and no TTD page gives their basics — name + map only, never invented timings
  { key: 'tmp_srikalahasti', ttd: false, note: 'tmp_not_ttd', query: 'Sri Kalahasteeswara Swamy Temple, Srikalahasti' },
  { key: 'tmp_kanipakam', ttd: false, note: 'tmp_not_ttd', query: 'Sri Varasiddhi Vinayaka Swamy Temple, Kanipakam' }
];

// Official links used by the first-timer guide and the SRIVANI card (all linked from tirumala.org)
export const LINKS = {
  sarva: `${SRC}Sarvadarshanam.aspx`,
  sed: `${SRC}SpecialEntryDarshan.aspx`,
  dress: `${SRC}DressCode.aspx`,
  dos: `${SRC}Dos_Donot.aspx`,
  srivani: `${SRC}SRIVANI.aspx`,
  srivaniDonate: 'https://tirupatibalaji.ap.gov.in/#/srivaniedonations',
  hundi: 'https://ttdevasthanams.ap.gov.in/home/dashboard',
  booking: 'https://ttdevasthanams.ap.gov.in/home/dashboard'
};
