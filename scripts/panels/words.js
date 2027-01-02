// One picture after another: [headline, the word under glass in brackets; the line beneath], and the colour it stands in.
// The Arabic pictures show no English meanings; the meanings are AI's, and said to be.
/** Apple's app has no "Beta": there it says "Can be wrong", and so do its pictures. */
export const forApple = ([h, t]) => [h, t.replace(/ Beta$/, '. It can be wrong').replace(/\.\. /, '. ').replace(/تجريبي$/, 'وقد يخطئ')]
export const ALL = {
  mark: { sky: ['#6b4c1a', '#0d0803'], en: ['[Read.] Listen.|Understand.', 'The Quran, and the Two Holy Mosques with it'], ar: ['[اقرأ.] استمع.|تدبّر.', 'القرآن الكريم، ومعه الحرمان الشريفان'] },
  khutbah: { sky: ['#1f7a58', '#03150f'], en: ['Understand|the [khutbah]', 'Makkah and Madinah, with English or Urdu beneath the Arabic. AI translation'], ar: ['الخطبة|[كلمةً] بكلمة', 'خطب الحرمين، تُضاء الكلمات مع صوت الخطيب'] },
  dua: { sky: ['#3f51b0', '#0a0d2a'], en: ['Follow the|Witr [dua]', 'Each word lights as the imam says it, with its meaning. AI translation'], ar: ['دعاء [الوتر]|أمام عينيك', 'أدعية الحرمين في رمضان، مكتوبةً مع صوت الإمام'] },
  fath: { sky: ['#6d3f72', '#150a1e'], en: ['Stuck? He says|the [next word]', 'Fath: recite from memory, and the imam helps when you stop. Beta'], ar: ['إذا توقفت|[فتح] عليك', 'اتلُ من حفظك، فإذا نسيت قال لك الإمام الكلمة التالية. تجريبي'] },
  who: { sky: ['#9a6a24', '#100a03'], en: ['[Who] is|reciting?', 'Let your phone listen, and it names the reciter. Beta'], ar: ['[من]|القارئ؟', 'دع هاتفك يستمع فيخبرك باسم القارئ. تجريبي'] },
  translation: { sky: ['#1d5f6b', '#04141a'], en: ['Know what|you [read]', 'Translation under each ayah, or the meaning of every word'] },
  player: { sky: ['#1d5f6b', '#04141a'], en: ['Hear it,|[word] by word', '44 reciters and 73 recordings, to stream or to keep'], ar: ['استمع|[كلمةً] كلمة', '٤٤ قارئًا و٧٣ تسجيلًا، للاستماع أو الحفظ'] },
  makkah: { sky: ['#a07a32', '#0f0a03'], en: ['[Makkah,]|prayer by prayer', 'And Madinah. Hear the prayers after they are posted, or watch live'], ar: ['[مكة]|صلاةً بصلاة', 'والمدينة أيضًا. استمع إلى الصلوات بعد نشرها أو شاهد البث المباشر'] },
  madinah: { sky: ['#a07a32', '#0f0a03'], en: ['[Madinah,]|prayer by prayer', 'And Makkah. Hear the prayers after they are posted, or watch live'], ar: ['[المدينة]|صلاةً بصلاة', 'ومكة أيضًا. استمع إلى الصلوات بعد نشرها أو شاهد البث المباشر'] },
  day: { sky: ['#7d3f6a', '#170a16'], en: ['The surah|of [today]', 'Al-Kahf on Friday, Al-Mulk at night. Each flower has a petal for every ayah'], ar: ['سورة|[اليوم]', 'الكهف يوم الجمعة، والملك ليلًا. وفي كل زهرة بتلة لكل آية'] },
  archive: { sky: ['#2c57b4', '#060f2a'], en: ['Taraweeh,|year by [year]', 'Makkah since 1414 AH and Madinah since 1416'], ar: ['التراويح|[عامًا] بعد عام', 'مكة منذ ١٤١٤هـ والمدينة منذ ١٤١٦هـ'] },
  page: { sky: ['#6b4c1a', '#060402'], en: ['Every [page,]|as printed', 'All 604 pages of the King Fahd mushaf, online and offline'], ar: ['كل [صفحة]|كما طُبعت', 'صفحات مصحف الملك فهد كلها، بالإنترنت وبدونه'] },
  recite: { sky: ['#6b4c1a', '#060402'], en: ['It [follows]|your voice', 'Recite aloud and the page keeps your place. Beta'], ar: ['[يتبع]|صوتك', 'اتلُ بصوتك فتحفظ الصفحة موضعك. تجريبي'] },
  spread: { sky: ['#6b4c1a', '#1c1106'], en: ['Two [pages,]|side by side', 'All 604 pages of the King Fahd mushaf, open as you hold it'], ar: ['صفحتان|[متقابلتان]', 'صفحات مصحف الملك فهد كلها، مفتوحة بين يديك'] },
  banner: { sky: ['#8a6224', '#0d0803'], en: ["[Al Mau'iza]", 'Read, listen to and understand the Quran'], ar: ['[الموعظة]', 'اقرأ القرآن واستمع إليه وتدبّره'] },
}
