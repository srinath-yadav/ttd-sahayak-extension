// TTD Sahayak — Booking helper (content script on ttdevasthanams.ap.gov.in)
//
// 1. FINDS the pilgrim-details form by MEANING, not by fixed names/ids: every field is classified
//    from its visible label, label attribute, aria-label, placeholder, name/id and nearby text.
// 2. TRIES to fill each field automatically, then CHECKS that the value really stuck.
// 3. For fields the site does not let an extension fill (TTD only accepts real keyboard/mouse input),
//    it switches to GUIDED PASTE: it copies the value, jumps to the field and the pilgrim presses ⌘V / Ctrl+V.
//    It moves to the next field by itself as soon as the value appears.
// So it keeps working whether TTD allows, partly allows or blocks automatic filling — without bypassing anything.
//
// Safety: it NEVER clicks Continue / Pay / Submit and NEVER touches captcha, OTP, password or mobile fields.

(() => {
  if (window.__ttdSahayakFill) return;
  window.__ttdSahayakFill = true;

  /* ---------------- Strings (5 languages) ---------------- */
  const STR = {
    en: {
      touchKey: 'long-press → Paste',
      changed:
        "TTD Sahayak couldn't read this form — TTD may have changed it. Please fill it yourself this time, and use “Report a problem” in the extension so we can fix it.",
      f_mobile: 'Mobile',
      f_gothram: 'Gothram',
      f_address: 'Address',
      nextUp: 'Next',
      btn: 'Fill with TTD Sahayak',
      title: 'Fill pilgrim details',
      rows: 'This form has {n} pilgrim row(s).',
      norows:
        'No pilgrim rows on this page yet — only contact details will be filled. If TTD shows no seva above, go back and select your seva again.',
      choose: 'Choose who is travelling (up to {n})',
      none: 'No pilgrims saved yet.',
      manage: 'Manage pilgrims',
      fill: 'Fill now',
      filling: 'Filling…',
      limit: 'This form has only {n} row(s).',
      safety: 'Never clicks Continue or Pay, never fills captcha or OTP.',
      close: 'Close',
      auto: '{n} field(s) filled automatically.',
      guide: 'TTD needs you to paste {n} field(s). We copy each value and jump to its field — just press {key}.',
      nothing: 'Everything is already filled.',
      allDone: 'All done ✓ Check every detail, then press Continue yourself.',
      progress: '{i} of {n}',
      pasteHint: 'Press {key} to paste',
      typeHint: 'Type this value',
      pickHint: 'Click the box, then the glowing option',
      waitHint: 'This box opens after the fields before it are filled',
      copy: 'Copy again',
      copied: 'Copied ✓',
      skip: 'Skip',
      stop: 'Stop',
      skipped: '{n} skipped — please fill those yourself (marked in orange).',
      pilgrim: 'Pilgrim {n}',
      contact: 'General details',
      pilTitle: 'Pilgrim details',
      genNone: 'Not saved yet — add them on the Pilgrims page',
      f_name: 'Name',
      f_age: 'Age',
      f_gender: 'Gender',
      f_idType: 'Photo ID',
      f_idNumber: 'ID number',
      f_email: 'Email',
      f_city: 'City',
      f_state: 'State',
      f_country: 'Country',
      f_pincode: 'Pincode'
    },
    te: {
      touchKey: 'నొక్కి పట్టుకుని → Paste',
      changed:
        'TTD సహాయక్ ఈ ఫారంను చదవలేకపోయింది — TTD దీన్ని మార్చి ఉండవచ్చు. ఈసారి మీరే నింపండి; సరిచేయడానికి ఎక్స్‌టెన్షన్‌లో “సమస్యను తెలియజేయండి” నొక్కండి.',
      f_mobile: 'మొబైల్',
      f_gothram: 'గోత్రం',
      f_address: 'చిరునామా',
      nextUp: 'తర్వాత',
      btn: 'TTD సహాయక్‌తో నింపండి',
      title: 'యాత్రికుల వివరాలు నింపండి',
      rows: 'ఈ ఫారంలో {n} యాత్రికుల వరుసలు ఉన్నాయి.',
      norows: 'ఈ పేజీలో ఇంకా యాత్రికుల వరుసలు లేవు — సంప్రదింపు వివరాలు మాత్రమే నింపుతాం. పైన సేవ చూపకపోతే, వెనక్కి వెళ్లి సేవను మళ్లీ ఎంచుకోండి.',
      choose: 'ఎవరు వస్తున్నారో ఎంచుకోండి ({n} వరకు)',
      none: 'ఇంకా ఎవరినీ సేవ్ చేయలేదు.',
      manage: 'యాత్రికులను నిర్వహించండి',
      fill: 'ఇప్పుడే నింపండి',
      filling: 'నింపుతోంది…',
      limit: 'ఈ ఫారంలో {n} వరుసలు మాత్రమే ఉన్నాయి.',
      safety: 'Continue, Pay ఎప్పుడూ నొక్కదు; క్యాప్చా, OTP నింపదు.',
      close: 'మూసివేయి',
      auto: '{n} ఖాళీలు ఆటోమేటిక్‌గా నిండాయి.',
      guide: '{n} ఖాళీలను మీరు పేస్ట్ చేయాలని TTD కోరుతోంది. ప్రతి విలువను కాపీ చేసి ఆ ఖాళీకి తీసుకెళ్తాం — మీరు {key} నొక్కండి చాలు.',
      nothing: 'అన్నీ ఇప్పటికే నిండి ఉన్నాయి.',
      allDone: 'అయిపోయింది ✓ అన్ని వివరాలు చూసుకుని, Continue మీరే నొక్కండి.',
      progress: '{n} లో {i}',
      pasteHint: 'పేస్ట్ చేయడానికి {key} నొక్కండి',
      typeHint: 'ఈ విలువను టైప్ చేయండి',
      pickHint: 'బాక్స్ నొక్కి, మెరుస్తున్న ఆప్షన్ ఎంచుకోండి',
      waitHint: 'ముందున్న ఖాళీలు నింపాక ఈ బాక్స్ తెరుచుకుంటుంది',
      copy: 'మళ్లీ కాపీ',
      copied: 'కాపీ అయింది ✓',
      skip: 'వదిలేయి',
      stop: 'ఆపు',
      skipped: '{n} వదిలేశారు — వాటిని మీరే నింపండి (ఆరెంజ్ రంగులో ఉన్నాయి).',
      pilgrim: 'యాత్రికుడు {n}',
      contact: 'సాధారణ వివరాలు',
      pilTitle: 'యాత్రికుల వివరాలు',
      genNone: 'ఇంకా సేవ్ చేయలేదు — యాత్రికుల పేజీలో చేర్చండి',
      f_name: 'పేరు',
      f_age: 'వయసు',
      f_gender: 'లింగం',
      f_idType: 'ఫోటో గుర్తింపు',
      f_idNumber: 'గుర్తింపు సంఖ్య',
      f_email: 'ఈమెయిల్',
      f_city: 'నగరం',
      f_state: 'రాష్ట్రం',
      f_country: 'దేశం',
      f_pincode: 'పిన్‌కోడ్'
    },
    ta: {
      touchKey: 'அழுத்திப் பிடி → Paste',
      changed:
        'TTD சஹாயக்கால் இந்தப் படிவத்தைப் படிக்க முடியவில்லை — TTD இதை மாற்றியிருக்கலாம். இந்த முறை நீங்களே நிரப்பவும்; சரிசெய்ய நீட்டிப்பில் “சிக்கலைத் தெரிவிக்கவும்” அழுத்தவும்.',
      f_mobile: 'கைபேசி',
      f_gothram: 'கோத்திரம்',
      f_address: 'முகவரி',
      nextUp: 'அடுத்து',
      btn: 'TTD சகாயக் மூலம் நிரப்பு',
      title: 'யாத்ரிகர் விவரங்களை நிரப்பு',
      rows: 'இந்தப் படிவத்தில் {n} யாத்ரிகர் வரிசைகள் உள்ளன.',
      norows:
        'இந்தப் பக்கத்தில் இன்னும் யாத்ரிகர் வரிசைகள் இல்லை — தொடர்பு விவரங்கள் மட்டும் நிரப்பப்படும். மேலே சேவை காட்டப்படவில்லை என்றால், பின்சென்று சேவையை மீண்டும் தேர்ந்தெடுக்கவும்.',
      choose: 'யார் வருகிறார்கள் எனத் தேர்ந்தெடுக்கவும் ({n} வரை)',
      none: 'இன்னும் யாரும் சேமிக்கப்படவில்லை.',
      manage: 'யாத்ரிகர்களை நிர்வகி',
      fill: 'இப்போது நிரப்பு',
      filling: 'நிரப்புகிறது…',
      limit: 'இந்தப் படிவத்தில் {n} வரிசைகள் மட்டுமே உள்ளன.',
      safety: 'Continue, Pay ஒருபோதும் அழுத்தாது; கேப்ட்சா, OTP நிரப்பாது.',
      close: 'மூடு',
      auto: '{n} புலங்கள் தானாக நிரப்பப்பட்டன.',
      guide:
        '{n} புலங்களை நீங்கள் ஒட்ட வேண்டும் என TTD கேட்கிறது. ஒவ்வொரு மதிப்பையும் நகலெடுத்து அந்தப் புலத்துக்குச் செல்வோம் — {key} அழுத்தினால் போதும்.',
      nothing: 'அனைத்தும் ஏற்கனவே நிரப்பப்பட்டுள்ளன.',
      allDone: 'முடிந்தது ✓ அனைத்தையும் சரிபார்த்து Continue-ஐ நீங்களே அழுத்தவும்.',
      progress: '{n} இல் {i}',
      pasteHint: 'ஒட்ட {key} அழுத்தவும்',
      typeHint: 'இந்த மதிப்பைத் தட்டச்சு செய்யவும்',
      pickHint: 'பெட்டியைத் தட்டி, ஒளிரும் விருப்பத்தைத் தேர்ந்தெடுக்கவும்',
      waitHint: 'முந்தைய புலங்கள் நிரம்பியதும் இந்தப் பெட்டி திறக்கும்',
      copy: 'மீண்டும் நகலெடு',
      copied: 'நகலெடுக்கப்பட்டது ✓',
      skip: 'தவிர்',
      stop: 'நிறுத்து',
      skipped: '{n} தவிர்க்கப்பட்டன — அவற்றை நீங்களே நிரப்பவும் (ஆரஞ்சு நிறம்).',
      pilgrim: 'யாத்ரிகர் {n}',
      contact: 'பொது விவரங்கள்',
      pilTitle: 'யாத்ரிகர் விவரங்கள்',
      genNone: 'இன்னும் சேமிக்கவில்லை — யாத்ரிகர் பக்கத்தில் சேர்க்கவும்',
      f_name: 'பெயர்',
      f_age: 'வயது',
      f_gender: 'பாலினம்',
      f_idType: 'புகைப்பட அடையாளம்',
      f_idNumber: 'அடையாள எண்',
      f_email: 'மின்னஞ்சல்',
      f_city: 'நகரம்',
      f_state: 'மாநிலம்',
      f_country: 'நாடு',
      f_pincode: 'அஞ்சல் குறியீடு'
    },
    hi: {
      touchKey: 'दबाकर रखें → Paste',
      changed:
        'TTD सहायक यह फ़ॉर्म पढ़ नहीं सका — शायद TTD ने इसे बदल दिया है। इस बार कृपया ख़ुद भरें, और ठीक करवाने के लिए एक्सटेंशन में “समस्या बताएँ” दबाएँ।',
      f_mobile: 'मोबाइल',
      f_gothram: 'गोत्र',
      f_address: 'पता',
      nextUp: 'अगला',
      btn: 'TTD सहायक से भरें',
      title: 'यात्री विवरण भरें',
      rows: 'इस फ़ॉर्म में {n} यात्री पंक्तियाँ हैं।',
      norows:
        'इस पेज पर अभी यात्री पंक्तियाँ नहीं हैं — सिर्फ़ संपर्क विवरण भरे जाएँगे। अगर ऊपर सेवा नहीं दिख रही, तो वापस जाकर सेवा फिर से चुनें।',
      choose: 'कौन जा रहा है चुनें ({n} तक)',
      none: 'अभी कोई यात्री सेव नहीं है।',
      manage: 'यात्री प्रबंधित करें',
      fill: 'अभी भरें',
      filling: 'भर रहे हैं…',
      limit: 'इस फ़ॉर्म में सिर्फ़ {n} पंक्तियाँ हैं।',
      safety: 'कभी Continue या Pay नहीं दबाता, कैप्चा या OTP नहीं भरता।',
      close: 'बंद करें',
      auto: '{n} फ़ील्ड अपने-आप भर गए।',
      guide: 'TTD चाहता है कि {n} फ़ील्ड आप पेस्ट करें। हम हर वैल्यू कॉपी करके उस फ़ील्ड पर ले जाएँगे — बस {key} दबाएँ।',
      nothing: 'सब कुछ पहले से भरा है।',
      allDone: 'हो गया ✓ हर विवरण जाँचें, फिर Continue ख़ुद दबाएँ।',
      progress: '{n} में से {i}',
      pasteHint: 'पेस्ट करने के लिए {key} दबाएँ',
      typeHint: 'यह वैल्यू टाइप करें',
      pickHint: 'बॉक्स पर क्लिक करें, फिर चमकता विकल्प चुनें',
      waitHint: 'पिछले फ़ील्ड भरने के बाद यह बॉक्स खुलेगा',
      copy: 'फिर से कॉपी',
      copied: 'कॉपी हो गया ✓',
      skip: 'छोड़ें',
      stop: 'रोकें',
      skipped: '{n} छोड़े गए — उन्हें ख़ुद भरें (नारंगी रंग में)।',
      pilgrim: 'यात्री {n}',
      contact: 'सामान्य विवरण',
      pilTitle: 'यात्री विवरण',
      genNone: 'अभी सेव नहीं — यात्री पेज पर जोड़ें',
      f_name: 'नाम',
      f_age: 'उम्र',
      f_gender: 'लिंग',
      f_idType: 'फ़ोटो पहचान',
      f_idNumber: 'पहचान संख्या',
      f_email: 'ईमेल',
      f_city: 'शहर',
      f_state: 'राज्य',
      f_country: 'देश',
      f_pincode: 'पिनकोड'
    },
    kn: {
      touchKey: 'ಒತ್ತಿ ಹಿಡಿಯಿರಿ → Paste',
      changed:
        'TTD ಸಹಾಯಕ್‌ಗೆ ಈ ಫಾರ್ಮ್ ಓದಲಾಗಲಿಲ್ಲ — TTD ಇದನ್ನು ಬದಲಿಸಿರಬಹುದು. ಈ ಬಾರಿ ನೀವೇ ತುಂಬಿ; ಸರಿಪಡಿಸಲು ಎಕ್ಸ್‌ಟೆನ್ಷನ್‌ನಲ್ಲಿ “ಸಮಸ್ಯೆ ತಿಳಿಸಿ” ಒತ್ತಿ.',
      f_mobile: 'ಮೊಬೈಲ್',
      f_gothram: 'ಗೋತ್ರ',
      f_address: 'ವಿಳಾಸ',
      nextUp: 'ಮುಂದೆ',
      btn: 'TTD ಸಹಾಯಕ್‌ನಿಂದ ತುಂಬಿ',
      title: 'ಯಾತ್ರಿಕರ ವಿವರಗಳನ್ನು ತುಂಬಿ',
      rows: 'ಈ ಫಾರ್ಮ್‌ನಲ್ಲಿ {n} ಯಾತ್ರಿಕರ ಸಾಲುಗಳಿವೆ.',
      norows:
        'ಈ ಪುಟದಲ್ಲಿ ಇನ್ನೂ ಯಾತ್ರಿಕರ ಸಾಲುಗಳಿಲ್ಲ — ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ಮಾತ್ರ ತುಂಬಲಾಗುತ್ತದೆ. ಮೇಲೆ ಸೇವೆ ಕಾಣದಿದ್ದರೆ, ಹಿಂದೆ ಹೋಗಿ ಸೇವೆಯನ್ನು ಮತ್ತೆ ಆಯ್ಕೆಮಾಡಿ.',
      choose: 'ಯಾರು ಬರುತ್ತಿದ್ದಾರೆ ಆಯ್ಕೆಮಾಡಿ ({n} ವರೆಗೆ)',
      none: 'ಇನ್ನೂ ಯಾರನ್ನೂ ಉಳಿಸಿಲ್ಲ.',
      manage: 'ಯಾತ್ರಿಕರನ್ನು ನಿರ್ವಹಿಸಿ',
      fill: 'ಈಗ ತುಂಬಿ',
      filling: 'ತುಂಬುತ್ತಿದೆ…',
      limit: 'ಈ ಫಾರ್ಮ್‌ನಲ್ಲಿ {n} ಸಾಲುಗಳು ಮಾತ್ರ ಇವೆ.',
      safety: 'Continue ಅಥವಾ Pay ಎಂದಿಗೂ ಒತ್ತುವುದಿಲ್ಲ; ಕ್ಯಾಪ್ಚಾ, OTP ತುಂಬುವುದಿಲ್ಲ.',
      close: 'ಮುಚ್ಚಿ',
      auto: '{n} ಕ್ಷೇತ್ರಗಳು ತಾನಾಗಿ ತುಂಬಿದವು.',
      guide:
        '{n} ಕ್ಷೇತ್ರಗಳನ್ನು ನೀವು ಪೇಸ್ಟ್ ಮಾಡಬೇಕೆಂದು TTD ಬಯಸುತ್ತದೆ. ಪ್ರತಿ ಮೌಲ್ಯವನ್ನು ಕಾಪಿ ಮಾಡಿ ಆ ಕ್ಷೇತ್ರಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತೇವೆ — {key} ಒತ್ತಿದರೆ ಸಾಕು.',
      nothing: 'ಎಲ್ಲವೂ ಈಗಾಗಲೇ ತುಂಬಿದೆ.',
      allDone: 'ಮುಗಿಯಿತು ✓ ಎಲ್ಲವನ್ನೂ ಪರಿಶೀಲಿಸಿ, Continue ನೀವೇ ಒತ್ತಿ.',
      progress: '{n} ರಲ್ಲಿ {i}',
      pasteHint: 'ಪೇಸ್ಟ್ ಮಾಡಲು {key} ಒತ್ತಿ',
      typeHint: 'ಈ ಮೌಲ್ಯವನ್ನು ಟೈಪ್ ಮಾಡಿ',
      pickHint: 'ಬಾಕ್ಸ್ ಒತ್ತಿ, ಹೊಳೆಯುವ ಆಯ್ಕೆಯನ್ನು ಆರಿಸಿ',
      waitHint: 'ಹಿಂದಿನ ಕ್ಷೇತ್ರಗಳು ತುಂಬಿದ ನಂತರ ಈ ಬಾಕ್ಸ್ ತೆರೆಯುತ್ತದೆ',
      copy: 'ಮತ್ತೆ ಕಾಪಿ',
      copied: 'ಕಾಪಿ ಆಯಿತು ✓',
      skip: 'ಬಿಡಿ',
      stop: 'ನಿಲ್ಲಿಸಿ',
      skipped: '{n} ಬಿಡಲಾಗಿದೆ — ಅವನ್ನು ನೀವೇ ತುಂಬಿ (ಕಿತ್ತಳೆ ಬಣ್ಣ).',
      pilgrim: 'ಯಾತ್ರಿಕ {n}',
      contact: 'ಸಾಮಾನ್ಯ ವಿವರಗಳು',
      pilTitle: 'ಯಾತ್ರಿಕರ ವಿವರಗಳು',
      genNone: 'ಇನ್ನೂ ಉಳಿಸಿಲ್ಲ — ಯಾತ್ರಿಕರ ಪುಟದಲ್ಲಿ ಸೇರಿಸಿ',
      f_name: 'ಹೆಸರು',
      f_age: 'ವಯಸ್ಸು',
      f_gender: 'ಲಿಂಗ',
      f_idType: 'ಫೋಟೋ ಗುರುತು',
      f_idNumber: 'ಗುರುತಿನ ಸಂಖ್ಯೆ',
      f_email: 'ಇಮೇಲ್',
      f_city: 'ನಗರ',
      f_state: 'ರಾಜ್ಯ',
      f_country: 'ದೇಶ',
      f_pincode: 'ಪಿನ್‌ಕೋಡ್'
    }
  };
  let lang = 'en';
  const tr = (k, v = {}) => (STR[lang]?.[k] ?? STR.en[k]).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
  const PASTE_KEY = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘V' : 'Ctrl+V';
  // Phones (mobile Chrome via the "TTD Fill" bookmark): there is no Ctrl+V — say long-press → Paste
  const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const pasteKey = () => (TOUCH ? tr('touchKey') : PASTE_KEY);

  /* ---------------- Field detection (by meaning) ---------------- */
  // Order matters: more specific types first.
  const TYPES = [
    // Never touched: captcha, OTP, passwords, verification codes
    ['skip', /captcha|\botp\b|one[\s-]?time|password|verification\s*code|security\s*code/i],
    ['mobile', /mobile|phone|cell\s*(no|number)|contact\s*(no|number)/i],
    ['gothram', /goth?ra(m)?\b|gotra/i],
    [
      'idNumber',
      /(photo\s*)?id\s*(proof\s*)?(number|no\b|#)|aadha?a?r\s*(number|no)|passport\s*(number|no)|voter\s*id\s*(number|no)|proof\s*number|idnumber/i
    ],
    ['idType', /(photo\s*)?id\s*(proof|type)|proof\s*type|id\s*card\s*type|idtype|identity\s*proof/i],
    ['email', /e-?mail/i],
    ['pincode', /pin\s*-?\s*code|postal\s*code|zip|pincode/i],
    ['address', /address|door\s*no|street/i],
    ['country', /country/i],
    ['state', /\bstate\b|pilgrimstate/i],
    ['city', /\bcity\b|\btown\b|pilgrimcity/i],
    ['age', /\bage\b|pilgrim-age/i],
    ['gender', /gender|\bsex\b/i],
    ['name', /\bname\b/i]
  ];
  const CONTACT_KEYS = ['email', 'mobile', 'gothram', 'address', 'city', 'state', 'country', 'pincode'];
  const CONTACT = new Set(CONTACT_KEYS);
  const ROW = new Set(['name', 'age', 'gender', 'idType', 'idNumber']);

  const visible = (el) =>
    !!(el.offsetParent || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';

  function labelText(el) {
    const parts = [];
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) parts.push(l.textContent);
    }
    const by = el.getAttribute('aria-labelledby');
    if (by) by.split(/\s+/).forEach((id) => parts.push(document.getElementById(id)?.textContent || ''));
    parts.push(el.getAttribute('aria-label') || '', el.getAttribute('label') || '', el.placeholder || '');
    const wrapLabel = el.closest('label');
    if (wrapLabel) parts.push(wrapLabel.textContent);
    // Nearby text: the smallest ancestor (up to 3 levels) that has its own short text
    let p = el.parentElement;
    for (let i = 0; i < 3 && p; i++, p = p.parentElement) {
      const own = [...p.querySelectorAll('label, span, p, div')]
        .filter((n) => !n.querySelector('input, select, textarea') && n.textContent.trim().length < 40)
        .map((n) => n.textContent.trim())
        .filter(Boolean);
      if (own.length) {
        parts.push(own[0]);
        break;
      }
    }
    return parts.join(' | ');
  }

  function classify(el) {
    const label = labelText(el);
    const attrs = `${el.name || ''} ${el.id || ''}`;
    for (const [type, re] of TYPES) if (re.test(label)) return { type, label };
    for (const [type, re] of TYPES) if (re.test(attrs)) return { type, label };
    return { type: null, label };
  }

  function scanForm() {
    const els = [...document.querySelectorAll('input, select, textarea, [role="combobox"]')].filter(
      (el) =>
        visible(el) &&
        !['hidden', 'checkbox', 'radio', 'submit', 'button', 'file', 'image'].includes(el.type) &&
        !el.closest('#ttd-sahayak-fill-host')
    );
    const contact = {};
    const rows = [];
    const unknown = [];
    let row = null;
    for (const el of els) {
      const { type, label } = classify(el);
      if (type === 'skip') continue;
      if (CONTACT.has(type)) {
        contact[type] ??= el;
      } else if (ROW.has(type)) {
        if (type === 'name' || !row || row[type]) rows.push((row = {})); // a Name field starts a new pilgrim row
        row[type] = el;
      } else if (/\*/.test(label) || el.required || el.getAttribute('aria-required') === 'true') {
        unknown.push(el);
      }
    }
    const pilgrimRows = rows.filter((r) => r.name && (r.age || r.idNumber || r.gender));
    return { contact, rows: pilgrimRows, unknown };
  }

  /* ---------------- Automatic filling (used when the site allows it) ---------------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) =>
    String(s ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const compact = (s) =>
    String(s ?? '')
      .replace(/[\s-]+/g, '')
      .toLowerCase();
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function protoSetter(el) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
    return Object.getOwnPropertyDescriptor(proto, 'value').set;
  }

  function nativeSet(el, value) {
    protoSetter(el).call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Second attempt for sites that only listen to key events
  async function typeKeys(el, value) {
    el.focus();
    nativeSet(el, '');
    const set = protoSetter(el);
    for (const ch of String(value)) {
      const opts = { key: ch, bubbles: true, cancelable: true };
      el.dispatchEvent(new KeyboardEvent('keydown', opts));
      el.dispatchEvent(new KeyboardEvent('keypress', opts));
      el.dispatchEvent(
        new InputEvent('beforeinput', { data: ch, inputType: 'insertText', bubbles: true, cancelable: true })
      );
      set.call(el, el.value + ch);
      el.dispatchEvent(new InputEvent('input', { data: ch, inputType: 'insertText', bubbles: true }));
      el.dispatchEvent(new KeyboardEvent('keyup', opts));
      await sleep(8);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
  }

  // A value only counts as filled if it is still there after the page had time to react
  async function stuck(el, check, ms = 250) {
    await sleep(ms);
    return el.isConnected && check(el.value);
  }

  async function autoText(el, value) {
    const ok = (v) => compact(v) === compact(value);
    if (ok(el.value)) return true;
    const original = el.value;
    el.focus();
    nativeSet(el, value);
    el.blur();
    if (await stuck(el, ok)) return true;
    await typeKeys(el, value);
    if (await stuck(el, ok)) return true;
    // Rejected: put the box back exactly as the page had it, so nothing half-filled is left behind
    if (el.isConnected && el.value !== original) protoSetter(el).call(el, original);
    return false;
  }

  function clickLike(el) {
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
    }
  }

  function visibleOptions() {
    return [
      ...document.querySelectorAll(
        '[role="option"], [role="menuitem"], li, [class*="option" i], [class*="listItem" i], [class*="menu-item" i]'
      )
    ].filter(
      (o) =>
        visible(o) &&
        !o.closest('#ttd-sahayak-fill-host') &&
        o.textContent.trim().length > 0 &&
        o.textContent.trim().length < 40
    );
  }

  const matches = (patterns, v) => patterns.some((re) => re.test(String(v ?? '').trim()));

  // Native <select> and custom dropdowns (read-only input + floating list)
  async function autoPick(el, patterns) {
    if (el instanceof HTMLSelectElement) {
      const opt = [...el.options].find((o) => matches(patterns, o.textContent));
      if (!opt) return false;
      if (el.value !== opt.value) nativeSet(el, opt.value);
      return stuck(el, () => matches(patterns, el.selectedOptions[0]?.textContent));
    }
    if (el.disabled) return false;
    if (matches(patterns, el.value)) return true;

    const before = new Set(visibleOptions());
    const container =
      el.closest('[class*="container" i], [class*="select" i], [class*="dropdown" i]') || el.parentElement;
    const openers = [el, container?.querySelector('img, svg, button, [class*="icon" i]')].filter(Boolean);

    for (const opener of openers) {
      clickLike(opener);
      await sleep(200);
      const fresh = visibleOptions().filter((o) => !before.has(o));
      const pool = (fresh.length ? fresh : visibleOptions()).sort(
        (a, b) => Number(container?.contains(b)) - Number(container?.contains(a))
      );
      const match = pool.find((o) => matches(patterns, o.textContent));
      if (match) {
        clickLike(match);
        for (let i = 0; i < 4; i++) {
          await sleep(150);
          if (matches(patterns, el.value)) return true;
        }
        break;
      }
    }
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return false;
  }

  const GENDER = {
    Male: [/^male$/i, /^m$/i, /^పురుష/],
    Female: [/^female$/i, /^f$/i, /^స్త్రీ/],
    Transgender: [/^trans/i, /^third/i, /^others?$/i]
  };
  const IDTYPE = {
    Aadhaar: [/aadha?a?r/i, /^uid/i],
    Passport: [/passport/i],
    'Voter ID': [/voter/i, /\bepic\b/i, /election/i]
  };

  function ageFrom(dob) {
    const d = new Date(dob + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    let a = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
    return String(a);
  }

  const maskId = (v) => (v.length > 4 ? '•'.repeat(v.length - 4) + v.slice(-4) : v);

  function outline(el, color) {
    // Outline the field's own small wrapper, not the whole pilgrim row
    let box = el;
    for (let p = el.parentElement, i = 0; p && i < 3; p = p.parentElement, i++) {
      if (p.querySelectorAll('input, select, textarea').length > 1) break;
      if (p.getBoundingClientRect().width <= el.getBoundingClientRect().width + 80) box = p;
    }
    box.style.outline = color ? `2px solid ${color}` : '';
    box.style.outlineOffset = color ? '3px' : '';
    box.style.borderRadius = color ? '6px' : '';
  }

  // A box with its own arrow icon (or read-only / <select> / combobox) is a dropdown, e.g. TTD's Country box
  function looksLikeDropdown(el) {
    if (el instanceof HTMLSelectElement || el.readOnly) return true;
    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') || el.list) return true;
    for (let p = el.parentElement, i = 0; p && i < 2; p = p.parentElement, i++) {
      if (p.querySelectorAll('input, select, textarea').length > 1) break;
      if (p.querySelector('img, svg')) return true;
    }
    return false;
  }
  const exact = (v) => [new RegExp(`^\\s*${escapeRe(String(v))}\\s*$`, 'i')];

  /* ---------------- Build the list of things to fill ---------------- */
  // Each task remembers WHERE its field is (contact key, or row + type), not the element itself,
  // because the site may redraw fields while the pilgrim is filling.
  function buildTasks(selected, contactData, withContact = true) {
    const { contact, rows } = scanForm();
    const tasks = [];
    for (const key of withContact ? CONTACT_KEYS : []) {
      const el = contact[key];
      if (el && !el.value && contactData?.[key]) {
        const value = String(contactData[key]);
        const pick = looksLikeDropdown(el);
        tasks.push({
          where: { key },
          kind: pick ? 'pick' : 'text',
          patterns: pick ? exact(value) : undefined,
          value,
          group: tr('contact'),
          field: key
        });
      }
    }
    selected.slice(0, rows.length).forEach((p, i) => {
      const group = tr('pilgrim', { n: i + 1 });
      const add = (type, kind, value, patterns) => {
        if (rows[i][type] && value) tasks.push({ where: { row: i, type }, kind, value, patterns, group, field: type });
      };
      add('name', 'text', p.name);
      add('age', 'text', ageFrom(p.dob));
      add('gender', 'pick', p.gender, GENDER[p.gender]);
      add('idType', 'pick', p.idType, IDTYPE[p.idType]);
      add('idNumber', 'text', p.idNumber);
    });
    // Follow the page's own order (TTD: Email, Country, State, City, Pincode, then each pilgrim)
    const pos = new Map(tasks.map((t) => [t, elOf(t)]));
    return tasks.sort((a, b) => {
      const ea = pos.get(a);
      const eb = pos.get(b);
      if (!ea || !eb || ea === eb) return 0;
      return ea.compareDocumentPosition(eb) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
  }

  function elOf(task) {
    const { contact, rows } = scanForm();
    return task.where.key ? contact[task.where.key] : rows[task.where.row]?.[task.where.type];
  }

  const isDone = (task, el) =>
    !!el && (task.kind === 'text' ? compact(el.value) === compact(task.value) : matches(task.patterns, el.value));

  // Try every task automatically. Once two fields of a kind are refused, the site is clearly blocking
  // extensions, so the rest of that kind go straight to guided paste (saves the pilgrim's time).
  // Try fields automatically. The site may protect some parts of the form and not others, so we test
  // each PART separately: General details text boxes, General details dropdowns, pilgrim text boxes and
  // pilgrim dropdowns. Whatever the site accepts gets filled; only refused parts go to guided paste.
  async function autoFill(tasks) {
    const { fillBlocked = {} } = await chrome.storage.local.get('fillBlocked');
    const partOf = (t) => `${t.where.key ? 'gen' : 'pil'}-${t.kind}`;
    const refused = {};
    const worked = {};
    const left = [];
    let filled = 0;
    for (const task of tasks) {
      const el = elOf(task);
      if (!el || isDone(task, el)) continue;
      const part = partOf(task);
      // Blocked last time → test just one field of this part; otherwise allow two tries
      const limit = fillBlocked[part] ? 1 : 2;
      let ok = false;
      if (worked[part] || (refused[part] ?? 0) < limit) {
        el.scrollIntoView({ block: 'center' });
        ok = task.kind === 'text' ? await autoText(el, task.value) : await autoPick(el, task.patterns);
        if (ok) worked[part] = true;
        else refused[part] = (refused[part] ?? 0) + 1;
      }
      if (ok) {
        filled++;
        outline(el, '');
      } else left.push(task);
    }
    // Remember per part, so next time we don't waste time — but still re-test one field each time
    const next = { ...fillBlocked };
    for (const part of new Set([...Object.keys(refused), ...Object.keys(worked)])) next[part] = !worked[part];
    chrome.storage.local.set({ fillBlocked: next });
    return { filled, left };
  }

  /* ---------------- Guided paste (for fields the site only lets a person fill) ---------------- */
  let guide = null;

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Older fallback: copy from a hidden text box
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      shadow.append(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
      return ok;
    }
  }

  function startGuide(tasks, onFinish, intro = '') {
    stopGuide();
    shadow.querySelector('.toast')?.remove();
    shadow.querySelector('.fab')?.setAttribute('hidden', ''); // keep the bottom of the form clear
    const tip = document.createElement('div');
    tip.className = 'tip';
    tip.innerHTML = `
      <div class="tip-top"><span class="tip-step"></span><span class="tip-what"></span></div>
      <div class="tip-intro"></div>
      <div class="tip-val"></div>
      <div class="tip-how"></div>
      <div class="tip-next"></div>
      <div class="tip-btns">
        <button type="button" class="tb copy"></button>
        <button type="button" class="tb skip"></button>
        <button type="button" class="tb stop"></button>
      </div>`;
    shadow.append(tip);
    guide = { tasks, i: -1, tip, skipped: [], timer: null, onFinish, el: null };
    tip.querySelector('.tip-intro').textContent = intro;
    const arrow = document.createElement('div');
    arrow.className = 'arrow';
    arrow.textContent = '➜';
    arrow.hidden = true;
    shadow.append(arrow);
    guide.arrow = arrow;
    tip.querySelector('.skip').textContent = tr('skip');
    tip.querySelector('.stop').textContent = tr('stop');
    tip.querySelector('.copy').addEventListener('click', async () => {
      const t = guide?.tasks[guide.i];
      if (t && (await copy(t.value))) flashCopied();
      guide?.el?.focus();
    });
    tip.querySelector('.skip').addEventListener('click', () => {
      const t = guide.tasks[guide.i];
      guide.skipped.push(t);
      if (guide.el) outline(guide.el, '#f97316');
      next();
    });
    tip.querySelector('.stop').addEventListener('click', () => finish(true));
    document.addEventListener('keydown', onEsc, true);
    document.addEventListener('paste', onPaste, true);
    next();
    guide.timer = setInterval(tick, 150);
  }

  // While guiding, a paste may only go into the CURRENT highlighted box, and only once.
  // (Stops double ⌘V from repeating a value, e.g. age 27 becoming 272.)
  function onPaste(e) {
    if (!guide) return;
    const t = guide.tasks[guide.i];
    const cur = guide.el;
    const target = e.target;
    const isCurrent = cur && (target === cur || cur.contains(target));
    const isOurField = guide.tasks.some((x) => {
      const f = elOf(x);
      return f && (f === target || f.contains(target));
    });
    if (!isCurrent) {
      if (isOurField) {
        e.preventDefault();
        cur?.focus();
      }
      return;
    }
    if (t.kind !== 'text' || isDone(t, cur)) {
      e.preventDefault();
      return;
    }
    // Replace whatever is in the box instead of adding to it
    if (typeof cur.select === 'function') cur.select();
    setTimeout(tick, 60);
  }

  function onEsc(e) {
    if (e.key === 'Escape' && guide) finish(true);
  }

  function flashCopied() {
    const b = guide?.tip.querySelector('.copy');
    if (!b) return;
    b.textContent = tr('copied');
    setTimeout(() => guide && (b.textContent = tr('copy')), 1200);
  }

  async function next() {
    if (!guide) return;
    if (guide.el) outline(guide.el, guide.skipped.includes(guide.tasks[guide.i]) ? '#f97316' : '');
    guide.i++;
    // Skip anything that got filled meanwhile (e.g. the site filled it, or the pilgrim typed ahead)
    while (guide.i < guide.tasks.length && isDone(guide.tasks[guide.i], elOf(guide.tasks[guide.i]))) guide.i++;
    if (guide.i >= guide.tasks.length) return finish(false);

    const t = guide.tasks[guide.i];
    const el = elOf(t);
    guide.el = el;
    if (guide.i > 0) guide.tip.querySelector('.tip-intro').textContent = '';
    const tip = guide.tip;
    tip.querySelector('.tip-step').textContent = tr('progress', { i: guide.i + 1, n: guide.tasks.length });
    tip.querySelector('.tip-what').textContent = `${t.group} · ${tr('f_' + t.field)}`;
    tip.querySelector('.tip-val').textContent = t.field === 'idNumber' ? maskId(t.value) : t.value;
    const after = guide.tasks[guide.i + 1];
    tip.querySelector('.tip-next').textContent = after
      ? `${tr('nextUp')}: ${tr('f_' + after.field)}${after.group !== t.group ? ' · ' + after.group : ''}`
      : '';
    const copyBtn = tip.querySelector('.copy');

    if (!el) return next();
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    outline(el, '#e8590c');

    if (t.kind === 'pick') {
      // Leave no text box focused, so an extra ⌘V can't land in the previous field
      if (document.activeElement instanceof HTMLElement && document.activeElement !== el) document.activeElement.blur();
      copyBtn.hidden = true;
      tip.querySelector('.tip-how').textContent = el.disabled ? tr('waitHint') : tr('pickHint');
    } else {
      copyBtn.hidden = false;
      copyBtn.textContent = tr('copy');
      const copied = await copy(t.value);
      if (copied) {
        tip.querySelector('.tip-how').textContent = tr('pasteHint', { key: pasteKey() });
      } else {
        // Clipboard not allowed: show the full value so it can be typed
        tip.querySelector('.tip-val').textContent = t.value;
        tip.querySelector('.tip-how').textContent = tr('typeHint');
      }
      el.focus();
    }
    place();
  }

  // Keep the tip next to its field and move on as soon as the field holds the right value
  // When the pilgrim opens a dropdown, make the right option glow and point at it (one click, no reading)
  function highlightOption(t, el) {
    clearHighlight();
    if (t.kind !== 'pick' || !el) return;
    const container =
      el.closest('[class*="container" i], [class*="select" i], [class*="dropdown" i]') || el.parentElement;
    const r = el.getBoundingClientRect();
    const dist = (o) => {
      const q = o.getBoundingClientRect();
      return Math.abs(q.left - r.left) + Math.abs(q.top - r.bottom);
    };
    const opt = visibleOptions()
      .filter((o) => matches(t.patterns, o.textContent))
      .sort((a, b) => Number(container?.contains(b)) - Number(container?.contains(a)) || dist(a) - dist(b))[0];
    if (!opt || dist(opt) > 400) return;
    guide.hl = { el: opt, style: opt.getAttribute('style') };
    opt.style.outline = '3px solid #e8590c';
    opt.style.outlineOffset = '-3px';
    opt.style.background = '#fff1e6';
    opt.style.fontWeight = '800';
    opt.style.borderRadius = '6px';
    const q = opt.getBoundingClientRect();
    const arrow = guide.arrow;
    arrow.hidden = false;
    arrow.style.top = `${q.top + q.height / 2 - 14}px`;
    arrow.style.left = `${Math.max(4, q.left - 34)}px`;
  }

  function clearHighlight() {
    if (!guide) return;
    if (guide.hl) {
      const { el, style } = guide.hl;
      if (style == null) el.removeAttribute('style');
      else el.setAttribute('style', style);
      guide.hl = null;
    }
    if (guide.arrow) guide.arrow.hidden = true;
  }

  function tick() {
    if (!guide) return;
    const t = guide.tasks[guide.i];
    const el = elOf(t) || guide.el;
    if (el !== guide.el) guide.el = el; // the site redrew the field
    if (t.kind === 'pick' && el) {
      guide.tip.querySelector('.tip-how').textContent = el.disabled ? tr('waitHint') : tr('pickHint');
    }
    if (isDone(t, el)) {
      clearHighlight();
      return next();
    }
    highlightOption(t, el);
    place();
  }

  // Text boxes: card below the box. Dropdowns: card BESIDE the box, so it never covers the list that opens.
  function place() {
    if (!guide?.el?.isConnected) return;
    const r = guide.el.getBoundingClientRect();
    const tip = guide.tip;
    const w = tip.offsetWidth || 290;
    const h = tip.offsetHeight || 120;
    const gap = 12;
    const fitsY = (y) => y >= 8 && y + h <= innerHeight - 8;
    const clampX = (x) => Math.min(Math.max(8, x), innerWidth - w - 8);
    const clampY = (y) => Math.min(Math.max(8, y), innerHeight - h - 8);
    let top;
    let left;
    if (guide.tasks[guide.i]?.kind === 'pick') {
      top = clampY(r.top - 10);
      if (r.right + gap + w <= innerWidth - 8) left = r.right + gap;
      else if (r.left - gap - w >= 8) left = r.left - gap - w;
      else {
        // No room at the sides: go above the box (the list opens below it)
        left = clampX(r.left);
        top = Math.max(8, r.top - h - gap);
      }
    } else {
      left = clampX(r.left);
      top = fitsY(r.bottom + 8) ? r.bottom + 8 : Math.max(8, r.top - h - 8);
    }
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
  }

  function stopGuide() {
    if (!guide) return;
    clearHighlight();
    guide.arrow?.remove();
    clearInterval(guide.timer);
    guide.tip.remove();
    shadow.querySelector('.fab')?.removeAttribute('hidden');
    document.removeEventListener('keydown', onEsc, true);
    document.removeEventListener('paste', onPaste, true);
    guide = null;
  }

  function finish(stopped) {
    if (!guide) return;
    const { tasks, i, skipped, onFinish } = guide;
    // Take the cursor out of the last box, so an extra ⌘V right after the final paste can't double it
    const fields = tasks.map(elOf).filter(Boolean);
    if (fields.includes(document.activeElement)) document.activeElement.blur();
    const lateGuard = (e) => {
      if (fields.some((f) => f === e.target || f.contains(e.target)) && e.target.value) e.preventDefault();
    };
    document.addEventListener('paste', lateGuard, true);
    setTimeout(() => document.removeEventListener('paste', lateGuard, true), 1500);
    const notDone = stopped ? tasks.slice(Math.max(i, 0)) : [];
    stopGuide();
    for (const t of [...skipped, ...notDone]) {
      const el = elOf(t);
      if (el && !isDone(t, el)) outline(el, '#f97316');
      else if (el) outline(el, '');
    }
    const open = [...skipped, ...notDone].filter((t) => !isDone(t, elOf(t))).length;
    onFinish?.(open);
  }

  /* ---------------- Floating button + panel (Shadow DOM, isolated from site CSS) ---------------- */
  let host = null;
  let shadow = null;

  const CSS_TEXT = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, "Segoe UI", "Noto Sans Telugu", "Nirmala UI", sans-serif; }
    [hidden] { display: none !important; }
    .fab { position: fixed; left: 18px; bottom: 18px; z-index: 2147483646; display: flex; align-items: center; gap: 8px;
      padding: 10px 16px 10px 10px; border: 0; border-radius: 999px; cursor: pointer; color: #fff; font-size: 14px; font-weight: 700;
      background: linear-gradient(135deg, #e8590c, #b9400a 55%, #6e1414); box-shadow: 0 8px 24px rgba(110,20,20,.35), 0 0 0 3px rgba(246,196,83,.55); }
    .fab:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .fab img { width: 30px; height: 30px; border-radius: 50%; box-shadow: 0 0 0 2px #f6c453; }
    .panel { position: fixed; left: 18px; bottom: 78px; z-index: 2147483647; width: 340px; max-height: 70vh; overflow: auto;
      background: #fffaf3; color: #1d1712; border-radius: 16px; box-shadow: 0 20px 50px rgba(0,0,0,.3); }
    .head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; color: #fff; border-radius: 16px 16px 0 0;
      background: linear-gradient(135deg, #e8590c, #6e1414); }
    .head img { width: 34px; height: 34px; border-radius: 50%; box-shadow: 0 0 0 2px #f6c453; }
    .head b { flex: 1; font-size: 15px; }
    .x { border: 0; background: rgba(255,255,255,.2); color: #fff; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; font-size: 16px; }
    .body { padding: 12px 16px 16px; font-size: 13px; }
    .muted { color: #7d7268; font-size: 12px; margin: 0 0 8px; }
    .list { display: grid; gap: 6px; margin: 6px 0 10px; }
    .sec { margin: 2px 0 10px; }
    .sec-title { font-size: 12px; font-weight: 800; color: #b9400a; text-transform: uppercase; letter-spacing: .05em; margin: 4px 0 2px; }
    label.p small { overflow-wrap: anywhere; }
    label.p { display: flex; gap: 10px; align-items: center; padding: 8px 10px; border: 1px solid #eadfcf; border-radius: 10px; background: #fff; cursor: pointer; }
    label.p input { width: 16px; height: 16px; accent-color: #e8590c; }
    label.p small { display: block; color: #7d7268; }
    .btn { width: 100%; height: 40px; border: 0; border-radius: 10px; color: #fff; font-weight: 800; font-size: 14px; cursor: pointer;
      background: linear-gradient(135deg, #e8590c, #b9400a); }
    .btn[disabled] { opacity: .6; cursor: default; }
    .link { display: inline-block; margin-top: 10px; color: #b9400a; font-weight: 700; background: none; border: 0; padding: 0; cursor: pointer; font-size: 13px; }
    .msg { margin-top: 10px; padding: 9px 11px; border-radius: 10px; font-weight: 600; line-height: 1.45; }
    .msg.ok { background: #ecfdf3; color: #15803d; }
    .msg.warn { background: #fff7ed; color: #c2410c; }
    .safe { margin-top: 10px; font-size: 11.5px; color: #7d7268; }
    .tip { position: fixed; z-index: 2147483647; width: 290px; padding: 12px 14px; border-radius: 14px; color: #fff;
      background: linear-gradient(135deg, #b9400a, #6e1414); box-shadow: 0 14px 34px rgba(0,0,0,.35), 0 0 0 2px #f6c453;
      font-size: 13px; transition: top .2s ease, left .2s ease; animation: pop .25s ease both; }
    @keyframes pop { from { opacity: 0; transform: translateY(6px) scale(.98); } }
    .tip-top { display: flex; gap: 8px; align-items: center; font-size: 12px; opacity: .9; }
    .tip-step { background: rgba(255,255,255,.2); padding: 2px 8px; border-radius: 999px; font-weight: 700; }
    .arrow { position: fixed; z-index: 2147483647; width: 28px; height: 28px; display: grid; place-items: center;
      border-radius: 50%; color: #fff; font-size: 16px; font-weight: 900; pointer-events: none;
      background: linear-gradient(135deg, #e8590c, #b9400a); box-shadow: 0 0 0 2px #f6c453, 0 4px 10px rgba(0,0,0,.3);
      animation: nudge .7s ease-in-out infinite alternate; }
    @keyframes nudge { to { transform: translateX(5px); } }
    .tip-next { margin-top: 6px; font-size: 11.5px; opacity: .75; }
    .tip-next:empty { display: none; }
    .tip-intro { margin: 8px 0 2px; font-size: 12px; line-height: 1.4; opacity: .92; }
    .tip-intro:empty { display: none; }
    .tip-val { margin: 6px 0 2px; font-size: 16px; font-weight: 800; word-break: break-all; }
    .tip-how { font-weight: 700; color: #ffe3a3; }
    .tip-btns { display: flex; gap: 6px; margin-top: 10px; }
    .tb { flex: 1; height: 30px; border: 0; border-radius: 8px; cursor: pointer; font-weight: 700; font-size: 12.5px;
      background: rgba(255,255,255,.18); color: #fff; }
    .tb.copy { background: #f6c453; color: #4a2a00; }
    .tb:hover { filter: brightness(1.1); }
  `;

  function ensureHost() {
    if (host?.isConnected) return;
    host = document.createElement('div');
    host.id = 'ttd-sahayak-fill-host';
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS_TEXT;
    shadow.append(style);
    document.documentElement.append(host);
  }

  const logoUrl = () => chrome.runtime.getURL('assets/swamy-128.png');

  function showFab(show) {
    if (!show) {
      if (!guide) {
        host?.remove();
        host = null;
      }
      return;
    }
    ensureHost();
    if (shadow.querySelector('.fab')) return;
    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.innerHTML = `<img alt="">`;
    fab.querySelector('img').src = logoUrl();
    fab.append(tr('btn'));
    fab.addEventListener('click', togglePanel);
    shadow.append(fab);
  }

  async function togglePanel() {
    const open = shadow.querySelector('.panel');
    if (open) return open.remove();
    stopGuide();

    const { booking } = await chrome.storage.local.get('booking');
    const pilgrims = booking?.pilgrims ?? [];
    const contactData = booking?.contact ?? {};
    const { rows } = scanForm();
    const max = Math.max(rows.length, 1);

    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.innerHTML = `
      <div class="head"><img alt=""><b></b><button class="x" type="button">×</button></div>
      <div class="body">
        <div class="sec gen">
          <label class="p"><input type="checkbox" class="gen-on"><span><b class="gen-title"></b><small class="gen-sum"></small></span></label>
        </div>
        <div class="sec-title pil-title"></div>
        <p class="muted rows"></p>
        <p class="muted choose"></p>
        <div class="list"></div>
        <button class="btn fill" type="button"></button>
        <div class="out"></div>
        <button class="link manage" type="button"></button>
        <div class="safe"></div>
      </div>`;
    panel.querySelector('.head img').src = logoUrl();
    panel.querySelector('.head b').textContent = tr('title');
    panel.querySelector('.x').title = tr('close');
    panel.querySelector('.x').addEventListener('click', () => panel.remove());
    panel.querySelector('.rows').textContent = tr('rows', { n: rows.length });
    // General details (email, country, state, city, pincode) — shown separately from the pilgrims
    const { contact: contactEls } = scanForm();
    const genKeys = CONTACT_KEYS.filter((k) => contactEls[k]);
    const genSaved = genKeys.filter((k) => contactData[k]);
    const genOn = panel.querySelector('.gen-on');
    panel.querySelector('.gen-title').textContent = tr('contact');
    panel.querySelector('.pil-title').textContent = tr('pilTitle');
    if (!genKeys.length) {
      panel.querySelector('.gen').hidden = true;
    } else if (!genSaved.length) {
      genOn.checked = false;
      genOn.disabled = true;
      panel.querySelector('.gen-sum').textContent = tr('genNone');
    } else {
      genOn.checked = true;
      panel.querySelector('.gen-sum').textContent = genKeys
        .map((k) => contactData[k])
        .filter(Boolean)
        .join(' · ');
    }
    panel.querySelector('.safe').textContent = '🛡️ ' + tr('safety');
    panel.querySelector('.manage').textContent = tr('manage') + ' →';
    panel
      .querySelector('.manage')
      .addEventListener('click', () => chrome.runtime.sendMessage({ type: 'open-pilgrims' }));

    const list = panel.querySelector('.list');
    const fillBtn = panel.querySelector('.fill');
    fillBtn.textContent = tr('fill');

    if (!rows.length) {
      panel.querySelector('.choose').textContent = tr('norows');
    } else if (!pilgrims.length) {
      panel.querySelector('.choose').textContent = tr('none');
    } else {
      panel.querySelector('.choose').textContent = tr('choose', { n: max });
      pilgrims.forEach((p, i) => {
        const row = document.createElement('label');
        row.className = 'p';
        row.innerHTML = `<input type="checkbox"><span><b></b><small></small></span>`;
        row.querySelector('input').checked = i < max;
        row.querySelector('input').dataset.id = p.id;
        row.querySelector('b').textContent = p.name;
        row.querySelector('small').textContent = `${ageFrom(p.dob)} · ${p.gender} · ${p.idType}`;
        list.append(row);
      });
      list.addEventListener('change', (e) => {
        if (list.querySelectorAll('input:checked').length > max) {
          e.target.checked = false;
          showMsg(panel, 'warn', tr('limit', { n: max }));
        }
      });
    }

    fillBtn.addEventListener('click', async () => {
      const ids = [...list.querySelectorAll('input:checked')].map((c) => c.dataset.id);
      const selected = ids.map((id) => pilgrims.find((p) => p.id === id)).filter(Boolean);
      const tasks = buildTasks(selected, contactData, genOn.checked);
      if (!tasks.length) return showMsg(panel, 'ok', tr('nothing'));

      fillBtn.disabled = true;
      fillBtn.textContent = tr('filling');
      const { filled, left } = await autoFill(tasks);
      fillBtn.disabled = false;
      fillBtn.textContent = tr('fill');

      const autoLine = filled ? tr('auto', { n: filled }) + ' ' : '';
      if (!left.length) return showMsg(panel, 'ok', autoLine + tr('allDone'));

      // The site refused some fields: guide the pilgrim through them one by one
      panel.remove();
      startGuide(
        left,
        (open) => showToast(open ? tr('skipped', { n: open }) : tr('allDone'), open ? 'warn' : 'ok'),
        autoLine + tr('guide', { n: left.length, key: pasteKey() })
      );
    });

    shadow.append(panel);
  }

  function showMsg(panel, kind, text) {
    const out = panel.querySelector('.out');
    out.className = `out msg ${kind}`;
    out.textContent = text;
  }

  // Small message above the floating button
  function showToast(text, kind = 'ok') {
    shadow.querySelector('.toast')?.remove();
    const el = document.createElement('div');
    el.className = `toast msg ${kind}`;
    el.style.cssText =
      'position:fixed;left:18px;bottom:78px;width:340px;z-index:2147483646;box-shadow:0 10px 30px rgba(0,0,0,.2)';
    el.textContent = text;
    shadow.append(el);
    setTimeout(() => el.remove(), 9000);
  }

  /* ---------------- Watch the single-page app for the form ---------------- */
  let timer = null;
  let unreadableSeen = 0; // consecutive checks that found the form unreadable
  const warnedPaths = new Set();
  function check() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const { rows, contact } = scanForm();
      const found = Object.keys(contact).length;
      const ok = rows.length > 0 || found >= 3;
      // Show on the pilgrim form even before TTD draws the pilgrim rows (contact block alone is enough)
      showFab(ok);
      reportHealth(ok, rows.length, found);
    }, 400);
  }

  // If this is clearly the pilgrim form but we recognise almost none of it, TTD probably changed
  // the page: say so once (instead of a button that silently does nothing) and note it for
  // "Report a problem". Needs two checks in a row so a half-drawn page isn't flagged.
  function reportHealth(ok, rows, found) {
    const path = location.pathname;
    if (ok) {
      unreadableSeen = 0;
      chrome.storage.local.set({ fillHealth: { ok: true, at: Date.now(), path } });
      return;
    }
    const inputs = [...document.querySelectorAll('input, select, textarea')].filter(
      (el) => visible(el) && !['hidden', 'checkbox', 'radio', 'submit', 'button'].includes(el.type)
    ).length;
    const unreadable = globalThis.TTDSahayakFormHealth?.formUnreadable({
      pageText: document.body.innerText,
      inputs,
      contactFound: found,
      rows
    });
    unreadableSeen = unreadable ? unreadableSeen + 1 : 0;
    if (unreadableSeen < 2 || warnedPaths.has(path)) return;
    warnedPaths.add(path);
    chrome.storage.local.set({ fillHealth: { ok: false, at: Date.now(), path, inputs, found } });
    ensureHost();
    showToast(tr('changed'), 'warn');
  }

  chrome.storage.sync.get('settings').then(({ settings }) => {
    const want = settings?.lang || (navigator.language || 'en').slice(0, 2);
    lang = STR[want] ? want : 'en';
    check();
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
  });

  // Exposed for automated tests only
  window.__ttdSahayakTest = { scanForm, classify, buildTasks, autoFill };
})();
