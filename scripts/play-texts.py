"""Writes the folder the owner uploads from: python scripts/play-texts.py <folder>. Every text is held to Play's limits."""
import os, sys
EN = {
    'name': ("Al Mau'iza — الموعظة", 30),
    'short': ('Read, recite and memorise the Quran. Taraweeh from Makkah and Madinah. Free.', 80),
    'news': ("""A new app: a new Home, the printed Mushaf with Tajweed and IndoPak pages, and full Arabic.

• Recite and the page follows your voice (Beta)
• Repeat an ayah, then take your turn while its words light up
• Words lit as they are recited, in far more recordings
• Taraweeh of both Holy Mosques, year by year, and Friday khutbahs
• A daily reminder, a home screen player and a Quran widget""", 500),
    'full': ("""Read, recite and memorise the Quran, and listen to Taraweeh from the two Holy Mosques, year by year. Free, with no adverts and no account.

READ
The Madinah mushaf as it is printed, a coloured Tajweed page, and the IndoPak script. Tap a verse for its meaning and tafsir, or to hear it. Go to any surah, juz or page. Nine page colours, and larger text when you want it.

LISTEN
44 reciters and 73 recordings, among them Al-Husary, Al-Minshawi, Abdul Basit, As-Sudais and Al-Muaiqly, in Hafs and in other riwayat. Where a recording has been timed, each word lights up as it is recited. Repeat an ayah as often as you like, and take your turn after the reciter while its words light up in silence.

RECITE (BETA)
Recite aloud and the page follows you, word by word. It can point out a word left out or changed. A mistake stays marked until you have read its verse correctly three times. The listening is done on your phone, and your voice is not sent to anyone. A few seconds around each mistake are kept on your phone so that you can hear it again; you can turn that off or delete them in Settings. Mistake detection is still being tested and can be wrong. It does not replace a teacher.

MEMORISE
Hide the words and recite from memory. Take an exam from the surahs you choose. See which pages need reading again.

THE TWO HOLY MOSQUES
Taraweeh recordings from Makkah since 1414 AH and from Madinah since 1416 AH, by year, by imam and by surah, with the daily prayers, the live channels of both, and their Friday khutbahs, some with an English translation.

OFFLINE
Save a surah or a whole recording and hear it with no internet.

ENGLISH AND ARABIC
Both throughout, with a full right-to-left layout in Arabic.

Recordings are credited in the app to those who publish them.""", 4000),
}
AR = {
    'name': ("الموعظة — Al Mau'iza", 30),
    'short': ('اقرأ القرآن واتلُه واحفظه، واستمع إلى تراويح مكة والمدينة. مجاني.', 80),
    'news': ("""تطبيق جديد: واجهة جديدة، والمصحف المطبوع مع صفحات التجويد والخط الهندي الباكستاني، وواجهة عربية كاملة.

• اتلُ فتتبع الصفحة صوتك (تجريبي)
• كرّر الآية، ثم اتلُها في دورك وكلماتها تُضاء
• كلمات تُضاء مع التلاوة في تسجيلات أكثر بكثير
• تراويح الحرمين سنةً بعد سنة، وخطب الجمعة
• تذكير يومي، ومشغّل وأداة للقرآن على الشاشة الرئيسية""", 500),
    'full': ("""اقرأ القرآن واتلُه واحفظه، واستمع إلى تراويح الحرمين الشريفين سنةً بعد سنة. مجاني، بلا إعلانات وبلا حساب.

القراءة
مصحف المدينة كما طُبع، وصفحة ملوّنة بأحكام التجويد، والخط الهندي الباكستاني. المس آية لترى معناها وتفسيرها أو لتسمعها. انتقل إلى أي سورة أو جزء أو صفحة. تسعة ألوان للصفحة، وخط أكبر متى أردت.

الاستماع
44 قارئًا و73 تسجيلًا، منهم الحصري والمنشاوي وعبد الباسط والسديس والمعيقلي، برواية حفص وروايات أخرى. وحيث ضُبط توقيت التسجيل تُضاء كل كلمة مع تلاوتها. كرّر الآية كما تشاء، ثم اتلُها بعد القارئ في دورك وكلماتها تُضاء في صمت.

التلاوة (تجريبي)
اتلُ بصوتك فتتبعك الصفحة كلمة كلمة، وتنبّهك إلى كلمة تُركت أو تغيّرت. يبقى الخطأ معلّمًا حتى تقرأ آيته صحيحة ثلاث مرات. يجري الاستماع على هاتفك، ولا يُرسل صوتك إلى أحد. وتُحفظ على هاتفك ثوانٍ قليلة حول كل خطأ لتسمعها من جديد، ويمكنك إيقاف ذلك أو حذفها من الإعدادات. كشف الأخطاء ما زال تجريبيًا وقد يخطئ، وهو لا يغني عن المعلّم.

الحفظ
أخفِ الكلمات واتلُ من حفظك، واختبر نفسك في السور التي تختارها، واعرف الصفحات التي تحتاج إلى مراجعة.

الحرمان الشريفان
تسجيلات التراويح من مكة منذ 1414هـ ومن المدينة منذ 1416هـ، بالسنة والإمام والسورة، مع الصلوات اليومية والقناتين المباشرتين وخطب الجمعة، وبعضها مترجم إلى الإنجليزية.

بلا إنترنت
احفظ سورة أو تسجيلًا كاملًا واستمع إليه دون اتصال.

العربية والإنجليزية
في التطبيق كله، مع واجهة كاملة من اليمين إلى اليسار بالعربية.

تُنسب التسجيلات في التطبيق إلى ناشريها.""", 4000),
}
FILES = {'name': '1 App name', 'short': '2 Short description', 'full': '3 Full description', 'news': "4 Release notes (What's new)"}
for lang, t in (('English (en-US, default)', EN), ('Arabic (ar)', AR)):
    d = os.path.join(sys.argv[1], '2 Store text', lang)
    os.makedirs(d, exist_ok=True)
    for k, (text, most) in t.items():
        assert len(text) <= most, (lang, k, len(text))
        assert not any(ord(c) in (0x200e, 0x200f) or 0x202a <= ord(c) <= 0x202e or 0x2066 <= ord(c) <= 0x2069 for c in text), 'a hidden direction mark'
        open(os.path.join(d, FILES[k] + '.txt'), 'w', encoding='utf-8-sig', newline='\r\n').write(text)
        print(lang[:7], k, len(text), 'of', most)
