import type { Language } from './translations';

export interface InfoArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface ShippingMethodRow {
  method: string;
  cost: string;
  eta: string;
  notes: string;
}

export interface InfoPagesLocaleContent {
  common: {
    lastUpdatedLabel: string;
    lastUpdatedDate: string;
    preLaunchEntityTitle: string;
    preLaunchEntityNote: string;
    preLaunchFields: Array<{ label: string; value: string }>;
  };
  about: {
    title: string;
    subtitle: string;
    paragraphs: string[];
    pillarsTitle: string;
    pillars: Array<{ title: string; body: string }>;
  };
  howItWorks: {
    title: string;
    subtitle: string;
    steps: Array<{ title: string; body: string }>;
  };
  sellerGuide: {
    title: string;
    subtitle: string;
    sections: InfoArticleSection[];
    ctaButton: string;
    faqLinkLabel: string;
  };
  buyerGuide: {
    title: string;
    subtitle: string;
    sections: InfoArticleSection[];
    shippingLinkLabel: string;
  };
  shippingReturns: {
    title: string;
    subtitle: string;
    methodsTitle: string;
    methods: ShippingMethodRow[];
    freeThresholdBanner: string;
    sections: InfoArticleSection[];
  };
  faq: {
    title: string;
    subtitle: string;
    buyerSectionTitle: string;
    buyerItems: FaqEntry[];
    artisanSectionTitle: string;
    artisanSectionSubtitle: string;
    artisanItems: FaqEntry[];
  };
  help: {
    title: string;
    subtitle: string;
    intro: string;
    contactButton: string;
    reportButton: string;
    shippingButton: string;
    faqButton: string;
  };
  terms: {
    title: string;
    subtitle: string;
    sections: InfoArticleSection[];
  };
  privacy: {
    title: string;
    subtitle: string;
    sections: InfoArticleSection[];
  };
  contact: {
    title: string;
    subtitle: string;
    nameLabel: string;
    emailLabel: string;
    subjectLabel: string;
    messageLabel: string;
    submitButton: string;
    sentMessage: string;
    supportHoursNote: string;
  };
  report: {
    title: string;
    subtitle: string;
    guestFallbackName: string;
    typeLabel: string;
    types: {
      product: string;
      artisan: string;
      order: string;
      other: string;
    };
    reasonLabel: string;
    descriptionLabel: string;
    submitButton: string;
    sentMessage: string;
  };
  notFound: {
    seoTitle: string;
    heading: string;
    body: string;
    homeButton: string;
  };
}

const uz: InfoPagesLocaleContent = {
  common: {
    lastUpdatedLabel: 'Oxirgi yangilanish',
    lastUpdatedDate: '2026-yil 20-dekabr',
    preLaunchEntityTitle: 'Operator va yuridik rekvizitlar (ishga tushirishdan oldingi eslatma)',
    preLaunchEntityNote:
      "Eslatma: Tijoriy ishga tushirishdan oldin ushbu bo'limga platforma operatorining yakuniy davlat ro'yxatidan o'tgan yuridik rekvizitlari (MChJ yoki YaTT nomi, STIR, yuridik manzil, bank hisob raqami va MFO) rasman kiritiladi.",
    preLaunchFields: [
      { label: 'Loyiha nomi', value: 'Hunarim.uz savdo maydoni' },
      { label: 'Hudud va yurisdiksiya', value: "Toshkent shahri, O'zbekiston Respublikasi" },
      { label: 'Yuridik shaxs / STIR', value: "Ishga tushirishdan oldin rasmiy MChJ / YaTT rekvizitlari to'ldiriladi" },
      { label: 'Murojaat kanali', value: "Aloqa sahifasi (/contact) va qo'llab-quvvatlash tizimi orqali" },
    ],
  },
  about: {
    title: 'Hunarim.uz haqida',
    subtitle: "O'zbekiston qo'l mehnati merosini raqamli tijorat bilan bog'laydigan mustaqil savdo maydoni.",
    paragraphs: [
      "Hunarim.uz Rishton kulollari, Marg'ilon ipak to'quvchilari, Buxoro kashtachilari, Chust temirchilari hamda Samarqand va Xiva yog'och o'ymakorlariga o'z mahsulotlarini vositachilarsiz, adolatli narxda xaridorlarga yetkazish imkoniyatini beradi.",
      "Har bir usta ro'yxatdan o'tish vaqtida hujjat tekshiruvidan o'tadi, mahsulotlar esa katalogga chiqishidan avval moderatsiya qilinadi. Xaridorlar buyurtma holatini shaxsiy kabinet orqali real vaqt rejimida kuzatishi va bevosita hunarmand bilan muloqot qilishi mumkin.",
    ],
    pillarsTitle: 'Asosiy tamoyillarimiz',
    pillars: [
      {
        title: "Asl qo'l mehnati",
        body: "Platformada faqat an'anaviy yoki mualliflik qo'l mehnati asosida yaratilgan buyumlar joylashtiriladi.",
      },
      {
        title: 'Tasdiqlangan ustalar',
        body: "Hunarmand uyushmasi guvohnomasi yoki YaTT hujjati ma'muriyat tomonidan tekshiriladi.",
      },
      {
        title: 'Shaffof hisob-kitob',
        body: "Har bir ustaxona uchun alohida buyurtma yaratiladi, yetkazib berish va komissiya shartlari oldindan ko'rsatiladi.",
      },
    ],
  },
  howItWorks: {
    title: 'Hunarim.uz qanday ishlaydi',
    subtitle: 'Xaridorlar va hunarmandlar uchun sodda, shaffof savdo jarayoni.',
    steps: [
      {
        title: 'Mahsulotni tanlang',
        body: "Kategoriya, hudud va narx bo'yicha qidirib, o'zingizga yoqqan qo'l mehnati buyumini savatga qo'shing yoki usta bilan bog'laning.",
      },
      {
        title: 'Har bir ustaxona uchun alohida kuzatiladigan buyurtma',
        body: "Savatda turli ustalarning buyumlari bo'lsa, tizim har bir ustaxona uchun alohida raqamlangan buyurtma yaratadi va yetkazib berishni alohida hisoblaydi.",
      },
      {
        title: "Usta tayyorlaydi va jo'natadi",
        body: "Hunarmand buyurtmani tasdiqlaydi, xavfsiz qadoqlaydi hamda tayyorlash va jo'natish bosqichlarini yangilab boradi.",
      },
      {
        title: 'Qabul qiling va baholang',
        body: "Buyurtma qo'lingizga yetib borgach, sifatni tekshiring va boshqa xaridorlar uchun ustaga halol sharh qoldiring.",
      },
    ],
  },
  sellerGuide: {
    title: "Hunarmandlar uchun qo'llanma",
    subtitle: "Do'kon ochish, hujjat tasdiqlash, mahsulot joylash va buyurtmalarni boshqarish tartibi.",
    sections: [
      {
        heading: "1. Ustaxona ochish va hujjat tasdiqlash",
        paragraphs: [
          "Ro'yxatdan o'tishda «Hunarmand» turini tanlang, ustaxona nomi, hudud va mutaxassislik yo'nalishingizni kiriting. Shundan so'ng «Tasdiqlash» bo'limida Hunarmand uyushmasi guvohnomasi yoki YaTT hujjatini yuklang.",
          "Tasdiqlash hujjatlari faqat ma'muriyat tekshiruvi uchun maxfiy saqlanadi va odatda 24 soat ichida ko'rib chiqiladi.",
        ],
      },
      {
        heading: "2. Mahsulot e'lonini sifatli rasmiylashtirish",
        paragraphs: [
          "Har bir mahsulot uchun 1 tadan 5 tagacha tabiiy yorug'likda olingan aniq surat (JPG, PNG yoki WEBP, har biri 5 MB gacha) yuklang. Sarlavha (5–120 belgi), batafsil tavsif, material, o'lcham va tayyorlash muddatini aniq ko'rsating.",
        ],
        bullets: [
          "Barcha yangi yoki tahrirlangan e'lonlar katalogga chiqishidan oldin moderatsiyadan o'tadi.",
          "Buyurtma asosida tayyorlanadigan buyumlar uchun aniq tayyorlash kunlarini belgilang.",
        ],
      },
      {
        heading: '3. Buyurtmalarni qadoqlash, yetkazish va komissiya',
        paragraphs: [
          "Platforma xizmat haqi har bir yakunlangan buyurtmadan 7% ni tashkil qiladi (yetkazib berish to'lovisiz). Sopol va shisha buyumlar ikki qavatli havo yostiqli qutida, ipak va kashtalar esa namlikdan himoyalangan g'ilofda jo'natilishi shart.",
        ],
      },
    ],
    ctaButton: 'Hunarmand sifatida boshlash',
    faqLinkLabel: "Hunarmandlar uchun ko'p beriladigan savollar",
  },
  buyerGuide: {
    title: "Xaridorlar uchun qo'llanma",
    subtitle: "Xavfsiz xarid qilish, to'lov usullari, yetkazib berish va qaytarish tartibi.",
    sections: [
      {
        heading: '1. Mahsulot xususiyatlari va usta bilan aloqa',
        paragraphs: [
          "Har bir mahsulot sahifasida uning materiali, o'lchami, og'irligi, tayyorlash muddati va yetkazib berish usullari ko'rsatilgan. Savol tug'ilsa, «Ustaga yozish» yoki «Qo'ng'iroq qilish» orqali bevosita hunarmand bilan bog'lanishingiz mumkin.",
        ],
      },
      {
        heading: '2. Yetkazib berish va bepul yetkazib berish chegarasi',
        paragraphs: [
          "O'zbekiston bo'ylab kuryer (35 000 so'm, 2–4 ish kuni), pochta/BTS (25 000 so'm, 3–5 ish kuni) va ustaxonadan olib ketish (Bepul) usullari mavjud. Bitta ustaxonadan 650 000 so'm va undan yuqori xaridlar uchun yetkazib berish bepul hisoblanadi.",
        ],
      },
      {
        heading: '3. Buyurtmani bekor qilish va qaytarish',
        paragraphs: [
          "Buyurtma «Yo'lda» bosqichiga o'tguniga qadar Shaxsiy kabinetdan bekor qilinishi mumkin. Qabul qilingan standart buyumlar 7 kalendar kun ichida, yetkazishda shikastlangan buyumlar esa 48 soat ichida surat dalili bilan almashtiriladi yoki qaytariladi.",
        ],
      },
    ],
    shippingLinkLabel: "Batafsil yetkazib berish va qaytarish shartlari",
  },
  shippingReturns: {
    title: 'Yetkazib berish va qaytarish shartlari',
    subtitle: "O'zbekiston bo'ylab yetkazib berish tariflari, muddatlari va xaridorlarni himoya qilish qoidalari.",
    methodsTitle: 'Yetkazib berish usullari va tariflar',
    methods: [
      {
        method: 'Kuryer orqali yetkazish',
        cost: "35 000 so'm",
        eta: '2–4 ish kuni',
        notes: "Toshkent shahri va viloyat markazlariga eshikgacha yetkazish.",
      },
      {
        method: 'Pochta / BTS punktigacha',
        cost: "25 000 so'm",
        eta: '3–5 ish kuni',
        notes: "O'zbekistonning barcha tuman va shaharlaridagi filiallargacha.",
      },
      {
        method: 'Ustaxonadan olib ketish',
        cost: 'Bepul',
        eta: 'Kelishuvga ko‘ra',
        notes: "Buyurtma tasdiqlangach, usta manzilidan shaxsan olib ketish.",
      },
    ],
    freeThresholdBanner:
      "Bitta ustaxonadan 650 000 so'm va undan yuqori buyurtmalarda kuryer hamda pochta orqali yetkazib berish BEPUL.",
    sections: [
      {
        heading: "1. Ko'p ustaxonali savat va tayyorlash muddati",
        paragraphs: [
          "Agar savatingizda bir nechta ustaning mahsuloti bo'lsa, har bir ustaxona uchun alohida buyurtma shakllanadi va har bir ustaxonaning yetkazib berish haqi uning buyurtma summasiga qarab alohida hisoblanadi.",
          "Omborda mavjud buyumlar 1–2 ish kunida jo'natiladi. Buyurtma asosida tayyorlanadigan mahsulotlarda tayyorlash muddati mahsulot kartasida ko'rsatilgan kunlar bo'yicha hisoblanadi.",
        ],
      },
      {
        heading: '2. Qadoqlash va mo‘rt buyumlar xavfsizligi',
        paragraphs: [
          "Rishton sopol buyumlari ikki qavatli havo yostiqli himoya qutisiga, ipak va so'zana buyumlari namlikdan himoyalovchi o'ramga, Chust pichoqlari esa maxsus quti va qin bilan joylanadi.",
        ],
      },
      {
        heading: '3. Buyurtmani bekor qilish',
        paragraphs: [
          "Tayyor mahsulot buyurtmalarini usta «Yo'lda» holatiga o'tkazguniga qadar Shaxsiy kabinetning «Buyurtmalarim» bo'limidan bekor qilishingiz mumkin. Maxsus buyurtma asosida tayyorlanadigan ishlar uchun bekor qilish usta ishni boshlashidan («Tayyorlanmoqda» bosqichigacha) oldin amalga oshiriladi.",
        ],
      },
      {
        heading: '4. Qaytarish va shikastlangan mahsulotlarni almashtirish',
        paragraphs: [
          "Xaridor sifatli, ishlatilmagan va asl qadoqlanishi buzilmagan standart qo'l mehnati buyumini qabul qilgan kundan boshlab 7 kalendar kun ichida qaytarish so'rovi yuborishi mumkin (qaytarish logistikasi sababga qarab kelishiladi).",
          "Agar buyum tashish jarayonida shikastlangan yoki tavsifga mos kelmagan bo'lsa, 48 soat ichida qadoq va shikast suratlarini ilova qilgan holda murojaat yuboring — usta hisobidan 100% almashtirish yoki to'liq qaytarish ta'minlanadi.",
          "Individual o'lcham yoki shaxsiy buyurtma asosida maxsus tayyorlangan buyumlar ishlab chiqarish nuqsoni bo'lmagan hollarda qaytarilmaydi.",
        ],
      },
    ],
  },
  faq: {
    title: "Ko'p beriladigan savollar",
    subtitle: "Xaridorlar va hunarmandlar uchun yetkazib berish, to'lovlar, tasdiqlash va savdo qoidalari.",
    buyerSectionTitle: 'Xaridorlar uchun savollar',
    buyerItems: [
      {
        question: 'Yetkazib berish necha kun davom etadi va qachon bepul bo‘ladi?',
        answer:
          "Tayyor mahsulotlar O'zbekiston bo'ylab kuryer orqali 2–4 ish kunida (35 000 so'm), pochta orqali 3–5 ish kunida (25 000 so'm) yetkaziladi. Bitta ustaxonadan 650 000 so'm va undan yuqori xaridlar bepul yetkaziladi.",
      },
      {
        question: 'Barcha mahsulotlar haqiqiy qo‘l mehnatimi?',
        answer:
          "Ha. Barcha hunarmandlar ro'yxatdan o'tishda Hunarmand uyushmasi yoki YaTT hujjati tekshiruvidan o'tadi, har bir e'lon esa katalogga chiqishidan oldin moderatsiyadan o'tkaziladi.",
      },
      {
        question: 'Qanday to‘lov usullari qo‘llab-quvvatlanadi?',
        answer:
          "Buyurtmalarni Click, Payme, Uzum Bank (hozirda sinov/integratsiya rejimida), karta orqali qo'lda o'tkazma hamda yetkazib berishda naqd to'lov orqali rasmiylashtirish mumkin. Onlayn to'lovlar faqat server/webhook tekshiruvi orqali tasdiqlanadi.",
      },
      {
        question: 'Savatda bir nechta ustaning mahsuloti bo‘lsa qanday yetkaziladi?',
        answer:
          "Tizim savatni avtomatik ravishda ustaxonalar kesimida ajratadi va har bir usta uchun alohida kuzatiladigan buyurtma yaratadi.",
      },
      {
        question: 'Mahsulot yetkazishda shikastlansa nima qilish kerak?',
        answer:
          "Buyurtmani olgandan so'ng 48 soat ichida qadoq va mahsulot suratlarini «Buyurtmalarim» yoki «Muammo haqida xabar berish» (/report) bo'limi orqali yuboring — almashtirish yoki mablag'ni qaytarish tartibi qo'llaniladi.",
      },
    ],
    artisanSectionTitle: 'Hunarmandlar uchun savollar (Artisan FAQ)',
    artisanSectionSubtitle: "Ustaxona ochish, komissiya, hujjat tekshiruvi va buyurtmalarni bajarish bo'yicha javoblar.",
    artisanItems: [
      {
        question: 'Hunarim.uz da do‘kon ochish uchun qanday hujjatlar kerak?',
        answer:
          "O'zbekiston «Hunarmand» uyushmasi a'zolik guvohnomasi yoki Yakka tartibdagi tadbirkor (YaTT) guvohnomasi talab etiladi. Hujjatlar faqat admin tekshiruvi uchun yopiq omborda saqlanadi va 24 soat ichida ko'rib chiqiladi.",
      },
      {
        question: 'Platforma komissiyasi qancha va daromad qanday hisoblanadi?',
        answer:
          "Platforma komissiyasi mahsulot qiymatining 7% ini tashkil etadi (yetkazib berish haqi komissiyaga kirmaydi). Ustaxona kabinetidagi «Daromadlar va tahlil» bo'limida sof tushum avtomatik ko'rsatiladi.",
      },
      {
        question: 'E‘lon joylaganimdan keyin u qachon katalogda chiqadi?',
        answer:
          "Yangi va tahrirlangan mahsulot e'lonlari avval «Tasdiqlash kutilmoqda» holatiga tushadi. Ma'muriyat surat sifati, tavsif va haqiqiylik mezonlarini tekshirgach, e'lon ommaviy katalogga chiqariladi.",
      },
      {
        question: 'Mahsulot rasmlari va ma‘lumotlariga qanday talablar qo‘yiladi?',
        answer:
          "Har bir mahsulotga 1 tadan 5 tagacha JPG, JPEG, PNG yoki WEBP formatdagi surat yuklash mumkin (har biri maksimal 5 MB, profil rasmi maksimal 2 MB). Tabiiy yorug'likda olingan haqiqiy ustaxona suratlari tavsiya etiladi.",
      },
      {
        question: 'Buyurtma asosida (Made to order) mahsulot sotsam bo‘ladimi?',
        answer:
          "Ha. Omborda tayyor soni 0 bo'lsa ham «Buyurtma asosida tayyorlanadi» parametrini yoqib, aniq tayyorlash muddatini (masalan, 5–7 ish kuni) ko'rsatishingiz mumkin.",
      },
      {
        question: 'Qaytarish va yetkazishdagi shikastlanishlar qanday hal qilinadi?',
        answer:
          "Hunarmand mahsulotni qadoqlash standartlariga muvofiq jo'natishga mas'ul. Tashishda shikastlanish tasdiqlansa, almashtirish yoki qaytarish jarayoni qo'llab-quvvatlash jamoasi nazorati ostida amalga oshiriladi.",
      },
    ],
  },
  help: {
    title: 'Yordam markazi',
    subtitle: 'Buyurtma, yetkazib berish yoki ustaxona profilingiz bo‘yicha tezkor yordam',
    intro:
      "Savolingizga javob topish uchun avval FAQ yoki Yetkazib berish bo'limini ko'zdan kechiring. Agar individual yordam kerak bo'lsa, quyidagi bo'limlar orqali murojaat qiling:",
    contactButton: "Qo'llab-quvvatlashga murojaat",
    reportButton: 'Muammo haqida xabar berish',
    shippingButton: 'Yetkazib berish va qaytarish',
    faqButton: "Ko'p beriladigan savollar",
  },
  terms: {
    title: 'Foydalanish shartlari va ommaviy oferta',
    subtitle: "Hunarim.uz savdo maydonidan foydalanish, buyurtma berish va hunarmandlik faoliyati qoidalari",
    sections: [
      {
        heading: '1. Ommaviy oferta predmeti va platforma maqomi',
        paragraphs: [
          "Ushbu hujjat Hunarim.uz savdo maydoni (keyingi o'rinlarda «Platforma») orqali xaridorlar va mustaqil hunarmandlar (keyingi o'rinlarda «Sotuvchi») o'rtasidagi elektron tijorat munosabatlarini tartibga soluvchi ommaviy oferta hisoblanadi.",
          "Platformada ro'yxatdan o'tish yoki buyurtma rasmiylashtirish orqali foydalanuvchi mazkur Shartlar hamda Maxfiylik siyosatiga to'liq rozilik bildiradi.",
        ],
      },
      {
        heading: '2. Ro‘yxatdan o‘tish va hunarmandlarni tasdiqlash',
        paragraphs: [
          "Foydalanuvchilar ro'yxatdan o'tishda haqqoniy ism, telefon raqami va email manzilini ko'rsatishlari shart. Bir martalik tasdiqlash kodi (OTP) va hisob xavfsizligi ma'lumotlari uchinchi shaxslarga berilmasligi kerak.",
          "Sotuvchi sifatida faoliyat yuritish uchun usta Hunarmand uyushmasi guvohnomasi yoki YaTT hujjatini taqdim etishi zarur. Ma'muriyat hujjatlarni tekshirib, tasdiqlash yoki rad etish huquqiga ega.",
        ],
      },
      {
        heading: '3. Buyurtmalar, narxlar va ko‘p ustaxonali savat',
        paragraphs: [
          "Barcha narxlar O'zbekiston so'mida (UZS) ko'rsatiladi. Savatda bir nechta ustaning mahsuloti jamlanganda, tizim har bir ustaxona uchun alohida buyurtma raqami va yetkazib berish hisob-kitobini yaratadi.",
          "Narx va qoldiq soni buyurtma tasdiqlangan daqiqada qayd etiladi.",
        ],
      },
      {
        heading: '4. To‘lovlar, sinov (sandbox) rejimi va komissiya',
        paragraphs: [
          "Platformada Click, Payme, Uzum Bank, karta orqali qo'lda o'tkazma va yetkazib berishda naqd to'lov usullari qo'llab-quvvatlanadi. Onlayn to'lov provayderlari ishlab chiqarish kalitlari ulanmaguncha sinov (sandbox) rejimida ishlaydi va to'lov holati faqat server/webhook tekshiruvi orqali tasdiqlanadi.",
          "Sotuvchilar uchun platforma xizmat komissiyasi yakunlangan buyurtma summasining 7% ini tashkil etadi.",
        ],
      },
      {
        heading: '5. Yetkazib berish, bekor qilish va qaytarish',
        paragraphs: [
          "Yetkazib berish shartlari va qaytarish tartibi /shipping sahifasida batafsil belgilangan. Bitta ustaxonadan 650 000 so'm va undan yuqori xaridlar bepul yetkaziladi.",
          "Xaridor buyurtmani jo'natishdan oldin bekor qilish, standart buyumlarni 7 kun ichida qaytarish hamda tashishda shikastlangan mahsulotlarni 48 soat ichida almashtirish huquqiga ega.",
        ],
      },
      {
        heading: '6. Taqiqlangan harakatlar va kontent moderatsiyasi',
        paragraphs: [
          "Platformada faqat qonuniy, asl qo'l mehnati mahsulotlari sotilishiga ruxsat beriladi. Ommaviy zavod mahsulotlarini qo'l mehnati sifatida sotish, soxta hujjat taqdim etish, qonun bilan cheklangan buyumlar joylash hamda muloqotda haqorat ishlatish qat'iyan man etiladi.",
          "Ma'muriyat qoidalarni buzgan e'lonlarni o'chirish yoki hisoblarni vaqtincha bloklash huquqini o'zida saqlab qoladi.",
        ],
      },
      {
        heading: '7. Nizolarni hal etish va qo‘llaniladigan huquq',
        paragraphs: [
          "Nizolar dastlab xaridor va usta o'rtasida ichki xabarlar orqali, hal bo'lmagan taqdirda Platformaning /contact va /report bo'limlari orqali ko'rib chiqiladi. Ushbu oferta O'zbekiston Respublikasining amaldagi qonunchiligiga muvofiq tartibga solinadi.",
        ],
      },
    ],
  },
  privacy: {
    title: 'Maxfiylik siyosati',
    subtitle: "Shaxsiy ma'lumotlarni yig'ish, himoyalash, saqlash va foydalanuvchi huquqlari tartibi",
    sections: [
      {
        heading: "1. Yig'iladigan ma'lumotlar toifalari",
        paragraphs: [
          "Platforma xizmat ko'rsatish uchun zarur bo'lgan minimal ma'lumotlarni qayta ishlaydi:",
        ],
        bullets: [
          "Hisob ma'lumotlari: to'liq ism, email manzili, telefon raqami, viloyat/tuman va foydalanuvchi roli.",
          "Buyurtma va yetkazib berish ma'lumotlari: qabul qiluvchi manzili, buyurtma tarkibi va to'lov tranzaksiya identifikatorlari (bank karta raqamlari yoki CVV kodlari Platformada saqlanmaydi).",
          "Hunarmand tasdiqlash ma'lumotlari: guvohnoma/YaTT fayllari, ustaxona tavsifi va bog'lanish kanallari.",
        ],
      },
      {
        heading: "2. Ma'lumotlarni qayta ishlash maqsadlari",
        paragraphs: [
          "Shaxsiy ma'lumotlar faqat buyurtmalarni rasmiylashtirish va yetkazish, bir martalik OTP tasdiqlash kodlarini yuborish, hunarmandlarning haqiqiyligini tekshirish, xaridor va usta o'rtasidagi muloqotni ta'minlash hamda firibgarlikning oldini olish uchun ishlatiladi.",
        ],
      },
      {
        heading: '3. Hunarmand hujjatlarining yopiq saqlanishi',
        paragraphs: [
          "Hunarmandlar yuborgan shaxsiy va tadbirkorlik guvohnomalari yopiq (private) saqlash omborida shifrlangan holda saqlanadi, ommaviy katalogda ko'rsatilmaydi va faqat vakolatli adminlar tomonidan tekshiruv maqsadida ko'riladi.",
        ],
      },
      {
        heading: '4. Uchinchi tomon xizmatlari va uzatish cheklovlari',
        paragraphs: [
          "Foydalanuvchi ma'lumotlari reklama maqsadlarida sotilmaydi yoki uchinchi shaxslarga berilmaydi. Ma'lumotlar faqat buyurtma bajarilishi doirasida tanlangan ustaxonaga (yetkazib berish manzili va aloqa raqami), SMS/Email OTP yetkazib beruvchi provayderlarga hamda to'lov shlyuzlariga zarur hajmda uzatiladi.",
        ],
      },
      {
        heading: '5. Xavfsizlik choralari va brauzer xotirasi',
        paragraphs: [
          "Ma'lumotlar bazasi darajasida Row Level Security (RLS) siyosatlari, HTTPS shifrlash hamda server tomonidagi webhook imzo tekshiruvi qo'llaniladi. Brauzerning localStorage xotirasi faqat til (UZ/EN/RU), yorug'/qorong'i mavzu va savat holatini saqlash uchun ishlatiladi.",
        ],
      },
      {
        heading: '6. Foydalanuvchi huquqlari',
        paragraphs: [
          "Siz Shaxsiy kabinet orqali profilingiz va manzillaringizni tahrirlashingiz, shuningdek /contact sahifasi orqali ma'lumotlaringizga kirish, ularni tuzatish yoki hisobni o'chirish bo'yicha so'rov yuborishingiz mumkin.",
        ],
      },
    ],
  },
  contact: {
    title: 'Aloqa',
    subtitle: "Savol va takliflaringizni yuboring — qo'llab-quvvatlash jamoamiz javob beradi.",
    nameLabel: 'Ismingiz',
    emailLabel: 'Email',
    subjectLabel: 'Mavzu',
    messageLabel: 'Xabar matni',
    submitButton: 'Yuborish',
    sentMessage: 'Murojaatingiz qabul qilindi. Tez orada javob beramiz.',
    supportHoursNote: "Qo'llab-quvvatlash vaqti: Dushanba–Shanba, 09:00–19:00 (Toshkent vaqti). Murojaatlar tizimda qayd etiladi.",
  },
  report: {
    title: 'Muammo haqida xabar berish',
    subtitle: "Noto'g'ri e'lon, soxta mahsulot yoki buyurtma sifati bo'yicha shikoyat yuboring.",
    guestFallbackName: 'Mehmon foydalanuvchi',
    typeLabel: 'Shikoyat turi',
    types: {
      product: "Mahsulot e'loni",
      artisan: "Hunarmand do'koni",
      order: 'Buyurtma muammosi',
      other: 'Boshqa masala',
    },
    reasonLabel: 'Qisqacha sabab',
    descriptionLabel: 'Batafsil izoh',
    submitButton: 'Xabar yuborish',
    sentMessage: "Xabaringiz ma'muriyatga yuborildi va ko'rib chiqish navbatiga qo'yildi.",
  },
  notFound: {
    seoTitle: 'Sahifa topilmadi (404)',
    heading: 'Sahifa topilmadi',
    body: "Siz qidirgan sahifa ko'chirilgan yoki mavjud emas.",
    homeButton: 'Bosh sahifaga qaytish',
  },
};

const en: InfoPagesLocaleContent = {
  common: {
    lastUpdatedLabel: 'Last updated',
    lastUpdatedDate: 'December 20, 2026',
    preLaunchEntityTitle: 'Operator & Legal Entity Notice (Pre-Launch)',
    preLaunchEntityNote:
      'Note: Final registered legal entity details for the platform operator (LLC or sole proprietorship name, Tax ID / TIN, registered office address, bank account, and MFO) will be officially populated here prior to commercial production launch.',
    preLaunchFields: [
      { label: 'Platform', value: 'Hunarim.uz Marketplace' },
      { label: 'Jurisdiction', value: 'Tashkent, Republic of Uzbekistan' },
      { label: 'Legal Entity / TIN', value: 'Final corporate registration details to be filled before launch' },
      { label: 'Support Channel', value: 'Contact form (/contact) and platform ticket queue' },
    ],
  },
  about: {
    title: 'About Hunarim.uz',
    subtitle: 'An independent marketplace connecting Uzbekistan’s living craft heritage directly with buyers.',
    paragraphs: [
      'Hunarim.uz empowers Rishton ceramicists, Margilan silk weavers, Bukhara suzani embroiderers, Chust bladesmiths, and Samarkand woodcarvers to sell authentic handmade goods directly from their workshops at fair prices.',
      'Every artisan undergoes credential verification during onboarding, and listings are reviewed before appearing publicly. Buyers can track each workshop order in real time and message masters directly.',
    ],
    pillarsTitle: 'Our Core Principles',
    pillars: [
      {
        title: 'Authentic Craftsmanship',
        body: 'Only original handmade and traditional craft works produced by masters are permitted.',
      },
      {
        title: 'Verified Workshops',
        body: 'Hunarmand Association certificates or sole-proprietor documents are checked by platform moderators.',
      },
      {
        title: 'Transparent Orders',
        body: 'Multi-workshop carts split cleanly into individual tracked orders with upfront shipping and commission rules.',
      },
    ],
  },
  howItWorks: {
    title: 'How Hunarim.uz Works',
    subtitle: 'A clear, transparent trading workflow for both buyers and craft masters.',
    steps: [
      {
        title: 'Choose your handmade piece',
        body: 'Browse by craft category, region, or price, inspect materials and dimensions, or message the artisan with custom questions.',
      },
      {
        title: 'Single checkout, per-workshop tracking',
        body: 'If your cart includes items from multiple artisans, the system automatically creates separate trackable orders for each workshop.',
      },
      {
        title: 'Artisan prepares and ships',
        body: 'The master confirms your order, packs fragile or delicate pieces safely, and updates fulfillment milestones.',
      },
      {
        title: 'Receive and review',
        body: 'Inspect your order upon arrival and leave a verified buyer review to support honest craftsmanship.',
      },
    ],
  },
  sellerGuide: {
    title: 'Artisan Seller Guide',
    subtitle: 'How to open your online workshop, pass verification, list products, and fulfill orders.',
    sections: [
      {
        heading: '1. Opening Your Workshop & Verification',
        paragraphs: [
          'Choose the "Artisan" role during registration and complete your workshop name, region, specialty, and bio. In the Verification tab, upload your Hunarmand Association certificate or YTT registration document.',
          'Verification documents are stored privately and reviewed by administrators, typically within 24 hours.',
        ],
      },
      {
        heading: '2. Creating High-Quality Listings',
        paragraphs: [
          'Upload 1 to 5 crisp, natural-light product photos (JPG, JPEG, PNG, or WEBP, up to 5 MB each). Include an accurate title (5–120 chars), full description, materials, dimensions, and realistic lead time.',
        ],
        bullets: [
          'New and edited listings go through moderation before appearing in the public catalog.',
          'Enable "Made to order" with clear production days when items are crafted on demand.',
        ],
      },
      {
        heading: '3. Packaging, Fulfillment & Commission',
        paragraphs: [
          'Hunarim.uz applies a flat 7% marketplace commission on completed product sales (excluding customer shipping fees). Ceramics must be double-boxed with cushioning, textiles sealed against moisture, and Chust knives packed in protective boxes.',
        ],
      },
    ],
    ctaButton: 'Start as an artisan',
    faqLinkLabel: 'Read the Artisan FAQ',
  },
  buyerGuide: {
    title: 'Buyer Guide',
    subtitle: 'Safe purchasing, artisan messaging, shipping rates, and return protections.',
    sections: [
      {
        heading: '1. Inspecting Details & Messaging Artisans',
        paragraphs: [
          'Every product page displays exact materials, dimensions, craft method, lead time, and delivery methods. Use "Message artisan" or "Call artisan" before ordering if you have custom sizing or gift requests.',
        ],
      },
      {
        heading: '2. Nationwide Shipping & Free Delivery Threshold',
        paragraphs: [
          'Choose Courier (35,000 UZS, 2–4 business days), Postal/BTS (25,000 UZS, 3–5 business days), or Workshop Pickup (Free). Orders of 650,000 UZS or more from a single workshop qualify for free delivery.',
        ],
      },
      {
        heading: '3. Cancellations & Buyer Protection',
        paragraphs: [
          'You may cancel an order in your Account until the artisan marks it as shipped. Eligible standard items can be returned within 7 calendar days, and transit damage reported within 48 hours with photos is replaced or refunded in full.',
        ],
      },
    ],
    shippingLinkLabel: 'Full Shipping & Returns Policy',
  },
  shippingReturns: {
    title: 'Shipping & Returns Policy',
    subtitle: 'Delivery rates across Uzbekistan, handcrafted lead times, cancellation windows, and return terms.',
    methodsTitle: 'Delivery Options & Rates',
    methods: [
      {
        method: 'Courier Delivery',
        cost: '35,000 UZS',
        eta: '2–4 business days',
        notes: 'Door-to-door delivery in Tashkent and regional centers.',
      },
      {
        method: 'Postal / BTS Pick-up Point',
        cost: '25,000 UZS',
        eta: '3–5 business days',
        notes: 'Nationwide delivery to regional postal and courier branches.',
      },
      {
        method: 'Workshop Pickup',
        cost: 'Free',
        eta: 'By arrangement',
        notes: 'Collect directly from the artisan workshop after confirmation.',
      },
    ],
    freeThresholdBanner:
      'Orders of 650,000 UZS or more from an individual workshop receive FREE courier or postal shipping.',
    sections: [
      {
        heading: '1. Multi-Artisan Carts & Production Lead Times',
        paragraphs: [
          'When a cart contains items from multiple workshops, separate tracked orders are created per workshop and shipping thresholds apply per workshop order.',
          'In-stock items dispatch within 1–2 business days. Made-to-order pieces require the preparation time specified on the product page before shipment.',
        ],
      },
      {
        heading: '2. Protective Craft Packaging',
        paragraphs: [
          'Workshops are required to use double-walled cushioned packaging for Rishton pottery, moisture-sealed wraps for Margilan silk and Bukhara suzani, and rigid boxes with sheaths for Chust knives.',
        ],
      },
      {
        heading: '3. Order Cancellation Policy',
        paragraphs: [
          'Standard ready-to-ship orders can be cancelled from Account -> Orders before the artisan marks the order as "In transit". Custom made-to-order requests should be cancelled prior to the "Preparing" stage.',
        ],
      },
      {
        heading: '4. Returns & Transit-Damage Replacements',
        paragraphs: [
          'Unused standard items in original packaging may be requested for return within 7 calendar days of delivery.',
          'If a piece arrives damaged in transit or materially differs from its listing, submit photos of the outer box and item within 48 hours via your order page or /report for a 100% replacement or refund.',
          'Custom-made or personalized items are non-returnable unless defective or damaged on arrival.',
        ],
      },
    ],
  },
  faq: {
    title: 'Frequently Asked Questions',
    subtitle: 'Answers for buyers and artisans covering verification, commissions, delivery, payments, and returns.',
    buyerSectionTitle: 'Buyer Questions',
    buyerItems: [
      {
        question: 'How long does shipping take and when is delivery free?',
        answer:
          'Ready-stock items arrive in 2–4 business days via courier (35,000 UZS) or 3–5 business days via postal service (25,000 UZS). Orders of 650,000 UZS or more from a single workshop ship free.',
      },
      {
        question: 'Are all products genuinely handmade?',
        answer:
          'Yes. Artisans verify their Hunarmand Guild or sole-proprietor credentials during onboarding, and every product listing is moderated before going live.',
      },
      {
        question: 'Which payment methods are supported?',
        answer:
          'You can choose Click, Payme, Uzum Bank (currently in sandbox/integration mode until live merchant keys are activated), manual card transfer, or cash on delivery. Online payment states are verified strictly server-side via webhooks.',
      },
      {
        question: 'What happens if I order from multiple artisans in one checkout?',
        answer:
          'Your checkout splits cleanly into separate tracked orders—one per workshop—so each artisan can confirm, craft, and ship independently.',
      },
      {
        question: 'What if a ceramic or fragile piece arrives damaged?',
        answer:
          'Report transit damage within 48 hours via /account/orders or /report with photos of the package and item. Verified transit damage qualifies for a full replacement or refund.',
      },
    ],
    artisanSectionTitle: 'Artisan FAQ',
    artisanSectionSubtitle: 'Everything craft masters need to know about onboarding, fees, moderation, and fulfillment.',
    artisanItems: [
      {
        question: 'What documents are required to verify an artisan shop?',
        answer:
          'Upload a valid Uzbekistan "Hunarmand" Association certificate or a registered Individual Entrepreneur (YTT) certificate in the Verification dashboard. Files remain confidential and are usually reviewed within 24 hours.',
      },
      {
        question: 'What is the marketplace commission and how are net earnings calculated?',
        answer:
          'Hunarim.uz charges a 7% marketplace commission on the product subtotal (delivery fees are excluded from commission). Net earnings are tracked transparently in your Artisan Analytics & Earnings dashboard.',
      },
      {
        question: 'When do new or edited product listings appear in the catalog?',
        answer:
          'Submitted listings enter "Pending review" status and go live once an administrator verifies the photos, materials, pricing, and craft authenticity.',
      },
      {
        question: 'What are the product image and listing requirements?',
        answer:
          'Upload 1–5 JPG, JPEG, PNG, or WEBP photos (max 5 MB each; avatar max 2 MB). Clear daylight workshop photos showing actual craftsmanship and accurate dimensions are required.',
      },
      {
        question: 'Can I sell made-to-order or custom-sized crafts?',
        answer:
          'Yes. Enable the "Made to order" toggle in the listing form and specify your production lead time (e.g., 5–7 business days). Buyers can also message you directly for custom requests.',
      },
      {
        question: 'How are damaged-in-transit claims or buyer returns handled?',
        answer:
          'Artisans are responsible for protective double-wall packaging. When a buyer provides timely photo proof of transit damage or material mismatch, support coordinates replacement dispatch or refund settlement.',
      },
    ],
  },
  help: {
    title: 'Help Center',
    subtitle: 'Quick assistance with orders, delivery, or your artisan workshop account',
    intro:
      'Review our FAQ or Shipping & Returns policy for immediate answers, or reach out directly using the support channels below:',
    contactButton: 'Contact support',
    reportButton: 'Report an issue',
    shippingButton: 'Shipping & returns',
    faqButton: 'Browse FAQ',
  },
  terms: {
    title: 'Terms of Service & Public Offer',
    subtitle: 'Rules governing marketplace usage, orders, artisan verification, and payments on Hunarim.uz',
    sections: [
      {
        heading: '1. Subject of the Public Offer & Marketplace Role',
        paragraphs: [
          'This document constitutes a public offer governing e-commerce interactions between buyers and independent artisans ("Sellers") on the Hunarim.uz marketplace ("Platform").',
          'By creating an account or placing an order, the user confirms acceptance of these Terms and the Privacy Policy.',
        ],
      },
      {
        heading: '2. Accounts & Artisan Credential Verification',
        paragraphs: [
          'Users must provide accurate contact details and keep login credentials and one-time verification (OTP) codes confidential.',
          'Artisans must submit valid Hunarmand Association or YTT registration documents prior to commercial publication. Administrators reserve the right to approve, request updates to, or reject verification submissions.',
        ],
      },
      {
        heading: '3. Ordering, Pricing & Multi-Workshop Split',
        paragraphs: [
          'All prices are listed in Uzbekistani Som (UZS). Carts containing items from multiple workshops automatically generate separate tracked orders per artisan workshop, with delivery fees calculated per workshop order.',
        ],
      },
      {
        heading: '4. Payments, Sandbox Disclosure & Seller Commission',
        paragraphs: [
          'Supported payment methods include Click, Payme, Uzum Bank, manual card transfer, and cash on delivery. Online payment gateways operate in sandbox/integration mode until live merchant credentials are configured; payment statuses are finalized exclusively via server-side webhook verification.',
          'Completed artisan orders are subject to a 7% marketplace commission applied to product subtotals.',
        ],
      },
      {
        heading: '5. Delivery, Cancellations & Returns',
        paragraphs: [
          'Detailed delivery rates (including free shipping from 650,000 UZS per workshop), cancellation cutoffs, and 7-day / 48-hour transit-damage return procedures are set out in our Shipping & Returns policy (/shipping).',
        ],
      },
      {
        heading: '6. Prohibited Goods & Moderation',
        paragraphs: [
          'Only lawful, authentic handmade crafts may be listed. Mass-produced resales presented as handmade, falsified documents, prohibited goods, and abusive communication are strictly prohibited and may result in listing removal or account suspension.',
        ],
      },
      {
        heading: '7. Dispute Resolution & Governing Law',
        paragraphs: [
          'Disputes should first be addressed through buyer–artisan messaging and may be escalated to platform moderation via /contact or /report. These Terms are governed by the applicable laws of the Republic of Uzbekistan.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How Hunarim.uz collects, protects, stores, and processes personal information',
    sections: [
      {
        heading: '1. Categories of Data We Collect',
        paragraphs: ['We collect only the minimum personal data needed to operate the marketplace safely:'],
        bullets: [
          'Account data: full name, email address, phone number, region/district, and account role.',
          'Order & fulfillment data: recipient shipping addresses, ordered items, and payment gateway transaction references (raw card numbers and CVVs are never stored on Hunarim.uz).',
          'Artisan verification data: uploaded Hunarmand/YTT certificates, workshop details, and public contact links.',
        ],
      },
      {
        heading: '2. Purpose of Processing',
        paragraphs: [
          'Personal data is used strictly to process and deliver orders, send OTP authentication codes, verify artisan credentials, enable buyer–seller messaging, and prevent fraud or unauthorized access.',
        ],
      },
      {
        heading: '3. Private Storage of Verification Documents',
        paragraphs: [
          'Artisan identity and guild documents are stored in private, access-controlled storage buckets accessible only to authorized platform administrators for verification review. They are never published publicly.',
        ],
      },
      {
        heading: '4. Third-Party Processors & Non-Sale Commitment',
        paragraphs: [
          'We never sell personal data. Necessary fulfillment details are shared solely with the fulfilling artisan workshop, OTP SMS/email delivery providers, and configured payment processors.',
        ],
      },
      {
        heading: '5. Security & Browser Storage',
        paragraphs: [
          'We enforce HTTPS transport, database Row Level Security (RLS), and cryptographic webhook verification. Browser localStorage stores only UI language (UZ/EN/RU), theme preference, and shopping cart state.',
        ],
      },
      {
        heading: '6. Your Data Rights',
        paragraphs: [
          'You may update your profile and addresses in your account dashboard, or contact us via /contact to request access, correction, or deletion of your personal data.',
        ],
      },
    ],
  },
  contact: {
    title: 'Contact Support',
    subtitle: 'Send your questions or feedback — our support team will respond promptly.',
    nameLabel: 'Your name',
    emailLabel: 'Email',
    subjectLabel: 'Subject',
    messageLabel: 'Message',
    submitButton: 'Send message',
    sentMessage: 'Your message has been received. We will reply shortly.',
    supportHoursNote: 'Support hours: Monday–Saturday, 09:00–19:00 (Tashkent time). All requests are logged in our support desk.',
  },
  report: {
    title: 'Report an Issue',
    subtitle: 'Report an inaccurate listing, suspected counterfeit item, or order issue.',
    guestFallbackName: 'Guest user',
    typeLabel: 'Report category',
    types: {
      product: 'Product listing',
      artisan: 'Artisan workshop',
      order: 'Order issue',
      other: 'Other issue',
    },
    reasonLabel: 'Short reason',
    descriptionLabel: 'Detailed description',
    submitButton: 'Submit report',
    sentMessage: 'Your report has been sent to platform moderators for review.',
  },
  notFound: {
    seoTitle: 'Page not found (404)',
    heading: 'Page not found',
    body: 'The page you are looking for may have been moved or does not exist.',
    homeButton: 'Back to homepage',
  },
};

const ru: InfoPagesLocaleContent = {
  common: {
    lastUpdatedLabel: 'Последнее обновление',
    lastUpdatedDate: '20 декабря 2026 г.',
    preLaunchEntityTitle: 'Реквизиты оператора и юридическая оговорка (до запуска)',
    preLaunchEntityNote:
      'Примечание: Итоговые зарегистрированные реквизиты оператора платформы (наименование ООО или ИП, ИНН, юридический адрес, расчётный счёт и МФО) будут официально заполнены здесь до коммерческого запуска сервиса.',
    preLaunchFields: [
      { label: 'Площадка', value: 'Торговая площадка Hunarim.uz' },
      { label: 'Юрисдикция', value: 'г. Ташкент, Республика Узбекистан' },
      { label: 'Юрлицо / ИНН', value: 'Финальные реквизиты ООО / ИП заполняются перед запуском' },
      { label: 'Канал связи', value: 'Форма обращения (/contact) и служба поддержки' },
    ],
  },
  about: {
    title: 'О Hunarim.uz',
    subtitle: 'Независимая площадка, соединяющая ремесленное наследие Узбекистана с покупателями без посредников.',
    paragraphs: [
      'Hunarim.uz даёт возможность риштанским гончарам, маргиланским ткачам шёлка, бухарским вышивальщицам сюзане, чустским ножевщикам и резчикам по дереву из Самарканда и Хивы продавать подлинные изделия ручной работы напрямую из мастерской по честной цене.',
      'Каждый мастер при регистрации проходит проверку документов, а карточки товаров проходят модерацию перед публикацией. Покупатели могут отслеживать статусы заказов в личном кабинете и общаться с мастером напрямую.',
    ],
    pillarsTitle: 'Наши принципы',
    pillars: [
      {
        title: 'Подлинная ручная работа',
        body: 'К размещению допускаются только оригинальные ремесленные и авторские изделия ручной работы.',
      },
      {
        title: 'Проверенные мастерские',
        body: 'Свидетельство ассоциации «Хунарманд» или документы ИП проверяются администрацией площадки.',
      },
      {
        title: 'Прозрачные расчёты',
        body: 'Корзина автоматически делится по мастерским, а условия доставки и комиссии известны заранее.',
      },
    ],
  },
  howItWorks: {
    title: 'Как работает Hunarim.uz',
    subtitle: 'Простой и прозрачный процесс покупки и продажи ремесленных изделий.',
    steps: [
      {
        title: 'Выберите изделие',
        body: 'Ищите по категориям, регионам и цене, изучайте материалы и размеры, либо задайте вопрос мастеру напрямую.',
      },
      {
        title: 'Единое оформление — отдельный трекинг по мастерским',
        body: 'Если в корзине товары от разных мастеров, система автоматически создаст отдельные отслеживаемые заказы для каждой мастерской.',
      },
      {
        title: 'Мастер готовит и отправляет',
        body: 'Ремесленник подтверждает заказ, бережно упаковывает изделие и обновляет этапы выполнения.',
      },
      {
        title: 'Получите и оцените',
        body: 'Проверьте изделие при получении и оставьте честный отзыв, поддерживая настоящих мастеров.',
      },
    ],
  },
  sellerGuide: {
    title: 'Гид для мастеров',
    subtitle: 'Как открыть мастерскую, пройти верификацию, оформить карточки товаров и отправлять заказы.',
    sections: [
      {
        heading: '1. Открытие мастерской и проверка документов',
        paragraphs: [
          'При регистрации выберите роль «Мастер», укажите название мастерской, регион и специализацию. В разделе «Верификация» загрузите свидетельство ассоциации «Хунарманд» или документ ИП (ЯТТ).',
          'Документы хранятся в закрытом хранилище и проверяются администрацией, как правило, в течение 24 часов.',
        ],
      },
      {
        heading: '2. Качественное оформление объявлений',
        paragraphs: [
          'Загрузите от 1 до 5 чётких фотографий при естественном освещении (JPG, JPEG, PNG или WEBP, до 5 МБ каждая). Укажите точное название (5–120 символов), описание, материалы, габариты и срок изготовления.',
        ],
        bullets: [
          'Новые и отредактированные объявления проходят модерацию перед показом в каталоге.',
          'Для изделий под заказ включите соответствующий переключатель и укажите точное число дней изготовления.',
        ],
      },
      {
        heading: '3. Упаковка, доставка и комиссия площадки',
        paragraphs: [
          'Комиссия платформы составляет 7% от стоимости проданных товаров (стоимость доставки комиссией не облагается). Керамика отправляется в двухслойных коробках с амортизацией, шёлк и вышивка — во влагозащитной упаковке, чустские ножи — в жёсткой коробке с ножнами.',
        ],
      },
    ],
    ctaButton: 'Начать как мастер',
    faqLinkLabel: 'Частые вопросы для мастеров',
  },
  buyerGuide: {
    title: 'Гид для покупателей',
    subtitle: 'Безопасная покупка, связь с мастером, тарифы доставки и условия возврата.',
    sections: [
      {
        heading: '1. Характеристики изделий и диалог с мастером',
        paragraphs: [
          'На странице каждого товара указаны материалы, размеры, техника изготовления, срок подготовки и способы доставки. При необходимости уточнить детали используйте кнопки «Написать мастеру» или «Позвонить».',
        ],
      },
      {
        heading: '2. Доставка по Узбекистану и порог бесплатной доставки',
        paragraphs: [
          'Доступны курьерская доставка (35 000 сум, 2–4 рабочих дня), почта / BTS (25 000 сум, 3–5 рабочих дней) и самовывоз из мастерской (Бесплатно). При заказе от 650 000 сум у одной мастерской доставка бесплатна.',
        ],
      },
      {
        heading: '3. Отмена заказа и защита покупателя',
        paragraphs: [
          'Вы можете отменить заказ в личном кабинете до перехода в статус «В пути». Стандартные товары надлежащего качества можно вернуть в течение 7 календарных дней, а повреждения при перевозке с фотофиксацией в течение 48 часов подлежат замене или возврату средств.',
        ],
      },
    ],
    shippingLinkLabel: 'Подробные условия доставки и возврата',
  },
  shippingReturns: {
    title: 'Условия доставки и возврата',
    subtitle: 'Тарифы доставки по Узбекистану, сроки изготовления, отмена и правила возврата изделий.',
    methodsTitle: 'Способы и тарифы доставки',
    methods: [
      {
        method: 'Курьерская доставка',
        cost: '35 000 сум',
        eta: '2–4 рабочих дня',
        notes: 'Доставка до двери по Ташкенту и областным центрам.',
      },
      {
        method: 'Почта / пункт BTS',
        cost: '25 000 сум',
        eta: '3–5 рабочих дней',
        notes: 'Доставка в отделения по всем регионам Узбекистана.',
      },
      {
        method: 'Самовывоз из мастерской',
        cost: 'Бесплатно',
        eta: 'По согласованию',
        notes: 'Получение лично в мастерской после подтверждения заказа.',
      },
    ],
    freeThresholdBanner:
      'При сумме заказа от 650 000 сум в рамках одной мастерской курьерская и почтовая доставка БЕСПЛАТНЫ.',
    sections: [
      {
        heading: '1. Корзина с несколькими мастерскими и сроки подготовки',
        paragraphs: [
          'Если в корзине изделия от разных мастеров, для каждой мастерской создаётся отдельный заказ, и порог бесплатной доставки рассчитывается отдельно по каждому заказу.',
          'Товары в наличии передаются в доставку в течение 1–2 рабочих дней; изделия под заказ изготавливаются в срок, указанный в карточке товара.',
        ],
      },
      {
        heading: '2. Защитная упаковка хрупких изделий',
        paragraphs: [
          'Риштанская керамика упаковывается в двухслойные коробки с воздушной защитой, шёлк и сюзане — в защитную влагостойкую упаковку, чустские ножи — в прочные коробки с ножнами.',
        ],
      },
      {
        heading: '3. Отмена заказа',
        paragraphs: [
          'Готовые заказы можно отменить в разделе «Мои заказы» до момента передачи в доставку («В пути»). Индивидуальные заказы можно отменить до начала этапа «Готовится».',
        ],
      },
      {
        heading: '4. Возврат и замена при повреждении в пути',
        paragraphs: [
          'Неиспользованное стандартное изделие в оригинальной упаковке можно заявить к возврату в течение 7 календарных дней с момента получения.',
          'Если товар получил повреждение при транспортировке или существенно не соответствует описанию, отправьте фото упаковки и изделия в течение 48 часов через карточку заказа или /report — гарантируется замена или полный возврат средств.',
          'Изделия, выполненные по индивидуальным размерам на заказ, возврату не подлежат, за исключением случаев брака или повреждения при доставке.',
        ],
      },
    ],
  },
  faq: {
    title: 'Частые вопросы',
    subtitle: 'Ответы для покупателей и мастеров о доставке, оплате, проверке документов и возвратах.',
    buyerSectionTitle: 'Вопросы покупателей',
    buyerItems: [
      {
        question: 'Сколько длится доставка и когда она бесплатна?',
        answer:
          'Готовые изделия доставляются по Узбекистану курьером за 2–4 рабочих дня (35 000 сум) или почтой за 3–5 рабочих дней (25 000 сум). Заказ от 650 000 сум у одной мастерской доставляется бесплатно.',
      },
      {
        question: 'Все ли товары — подлинная ручная работа?',
        answer:
          'Да. Мастера проходят проверку документов («Хунарманд» или ИП) при регистрации, а каждое объявление проверяется модератором перед публикацией.',
      },
      {
        question: 'Какие способы оплаты доступны?',
        answer:
          'Доступны Click, Payme, Uzum Bank (сейчас в тестовом/интеграционном режиме до подключения боевых ключей), перевод на карту и оплата наличными при получении. Онлайн-платежи подтверждаются только сервером через webhook.',
      },
      {
        question: 'Что происходит при заказе у нескольких мастеров сразу?',
        answer:
          'При оформлении система автоматически создаёт отдельный отслеживаемый заказ для каждой мастерской.',
      },
      {
        question: 'Что делать, если хрупкое изделие повреждено при доставке?',
        answer:
          'В течение 48 часов после получения отправьте фото упаковки и товара через «Мои заказы» или страницу /report — будет оформлена замена или возврат средств.',
      },
    ],
    artisanSectionTitle: 'Вопросы для мастеров (Artisan FAQ)',
    artisanSectionSubtitle: 'Подробно о регистрации, документах, комиссии 7%, модерации и отправке заказов.',
    artisanItems: [
      {
        question: 'Какие документы нужны для открытия магазина на Hunarim.uz?',
        answer:
          'Необходимо загрузить свидетельство члена ассоциации «Хунарманд» или свидетельство индивидуального предпринимателя (ИП / ЯТТ). Документы хранятся конфиденциально и проверяются обычно в течение 24 часов.',
      },
      {
        question: 'Какова комиссия площадки и как считается чистый доход?',
        answer:
          'Комиссия площадки составляет 7% от стоимости товаров в завершённых заказах (стоимость доставки не учитывается). Чистый доход отображается в разделе «Аналитика и доходы» кабинета мастера.',
      },
      {
        question: 'Когда новый товар появляется в публичном каталоге?',
        answer:
          'После отправки объявление получает статус «На модерации» и публикуется сразу после проверки администрацией качества фото, описания и подлинности ремесла.',
      },
      {
        question: 'Какие требования к фотографиям и параметрам карточки товара?',
        answer:
          'Допускается от 1 до 5 фото в формате JPG, JPEG, PNG или WEBP (до 5 МБ каждое; аватар профиля — до 2 МБ). Рекомендуются чёткие фото при дневном свете с указанием точных материалов и размеров.',
      },
      {
        question: 'Можно ли продавать изделия под заказ?',
        answer:
          'Да. Включите опцию «Изготавливается на заказ» в форме объявления и укажите реальный срок изготовления в днях. Покупатели также могут согласовать детали в личных сообщениях.',
      },
      {
        question: 'Как регулируются возвраты и повреждения при доставке?',
        answer:
          'Мастер обеспечивает надёжную защитную упаковку перед отправкой. При подтверждённом повреждении при перевозке или несоответствии описанию возврат или замена организуются при участии службы поддержки.',
      },
    ],
  },
  help: {
    title: 'Центр помощи',
    subtitle: 'Быстрая помощь по заказам, доставке или работе мастерской',
    intro:
      'Ознакомьтесь с разделами «Частые вопросы» и «Доставка и возврат» или свяжитесь с нашей командой через формы ниже:',
    contactButton: 'Написать в поддержку',
    reportButton: 'Сообщить о проблеме',
    shippingButton: 'Доставка и возврат',
    faqButton: 'Частые вопросы',
  },
  terms: {
    title: 'Условия использования и публичная оферта',
    subtitle: 'Правила пользования торговой площадкой Hunarim.uz, оформления заказов и работы мастеров',
    sections: [
      {
        heading: '1. Предмет публичной оферты и статус площадки',
        paragraphs: [
          'Настоящий документ является публичной офертой, регулирующей отношения электронной коммерции между покупателями и независимыми мастерами («Продавцами») на площадке Hunarim.uz («Платформа»).',
          'Регистрируясь на Платформе или оформляя заказ, пользователь подтверждает согласие с настоящими Условиями и Политикой конфиденциальности.',
        ],
      },
      {
        heading: '2. Регистрация и верификация мастеров',
        paragraphs: [
          'Пользователи обязаны указывать достоверные контактные данные и обеспечивать конфиденциальность пароля и одноразовых кодов подтверждения (OTP).',
          'Мастера предоставляют свидетельство «Хунарманд» или ИП для проверки администрацией. Администрация вправе подтвердить, запросить доработку или отклонить заявку.',
        ],
      },
      {
        heading: '3. Заказы, цены и разделение корзины по мастерским',
        paragraphs: [
          'Все цены указываются в узбекских сумах (UZS). При наличии в корзине товаров нескольких мастеров система автоматически формирует отдельные отслеживаемые заказы для каждой мастерской.',
        ],
      },
      {
        heading: '4. Оплата, тестовый (sandbox) режим и комиссия',
        paragraphs: [
          'Поддерживаются Click, Payme, Uzum Bank, перевод на карту и оплата наличными при получении. Онлайн-шлюзы работают в тестовом (sandbox) режиме до подключения боевых реквизитов мерчанта; статус оплаты подтверждается исключительно сервером через webhook.',
          'По завершённым заказам продавца применяется комиссия Платформы в размере 7% от стоимости товаров.',
        ],
      },
      {
        heading: '5. Доставка, отмена и возврат',
        paragraphs: [
          'Тарифы доставки (включая бесплатную доставку от 650 000 сум по мастерской), сроки отмены, 7-дневный возврат стандартных товаров и 48-часовая претензия по повреждению при доставке закреплены в разделе /shipping.',
        ],
      },
      {
        heading: '6. Запрещённые товары и модерация',
        paragraphs: [
          'Разрешена продажа только законных, подлинных изделий ручной работы. Запрещена выдача фабричной продукции за ручную работу, подделка документов, публикация запрещённых товаров и оскорбительное поведение. Администрация вправе удалять объявления и блокировать аккаунты при нарушениях.',
        ],
      },
      {
        heading: '7. Разрешение споров и применимое право',
        paragraphs: [
          'Споры решаются в диалоге между покупателем и мастером, а при необходимости — через службу модерации (/contact и /report). Настоящая оферта регулируется законодательством Республики Узбекистан.',
        ],
      },
    ],
  },
  privacy: {
    title: 'Политика конфиденциальности',
    subtitle: 'Порядок сбора, защиты, хранения и обработки персональных данных на Hunarim.uz',
    sections: [
      {
        heading: '1. Собираемые категории данных',
        paragraphs: ['Платформа обрабатывает минимальный объём данных, необходимый для работы сервиса:'],
        bullets: [
          'Данные аккаунта: полное имя, email, номер телефона, регион/район и роль пользователя.',
          'Данные заказов и доставки: адрес получателя, состав заказа и идентификаторы платежей (номера банковских карт и CVV на серверах Hunarim.uz не хранятся).',
          'Документы верификации мастеров: загруженные свидетельства «Хунарманд»/ИП и описание мастерской.',
        ],
      },
      {
        heading: '2. Цели обработки',
        paragraphs: [
          'Данные используются исключительно для оформления и доставки заказов, отправки OTP-кодов подтверждения, проверки подлинности мастеров, работы чата между покупателем и мастером и предотвращения мошенничества.',
        ],
      },
      {
        heading: '3. Закрытое хранение документов мастеров',
        paragraphs: [
          'Загруженные мастерами документы хранятся в закрытом хранилище с ограниченным доступом, не публикуются в каталоге и доступны только уполномоченным администраторам для проверки.',
        ],
      },
      {
        heading: '4. Третьи лица и запрет на продажу данных',
        paragraphs: [
          'Персональные данные не продаются и не передаются третьим лицам в рекламных целях. Необходимые сведения передаются только выполняющей заказ мастерской, провайдерам SMS/Email-уведомлений (OTP) и платёжным шлюзам.',
        ],
      },
      {
        heading: '5. Безопасность и локальное хранилище браузера',
        paragraphs: [
          'Применяются HTTPS-шифрование, политики Row Level Security (RLS) и проверка подписей webhook. Локальное хранилище браузера (localStorage) используется только для сохранения языка (UZ/EN/RU), темы оформления и корзины.',
        ],
      },
      {
        heading: '6. Права пользователей',
        paragraphs: [
          'Вы можете редактировать профиль и адреса в личном кабинете, а также направить запрос на доступ, исправление или удаление данных через страницу /contact.',
        ],
      },
    ],
  },
  contact: {
    title: 'Контакты и поддержка',
    subtitle: 'Отправьте вопрос или предложение — наша команда поддержки ответит вам в ближайшее время.',
    nameLabel: 'Ваше имя',
    emailLabel: 'Email',
    subjectLabel: 'Тема',
    messageLabel: 'Текст сообщения',
    submitButton: 'Отправить',
    sentMessage: 'Ваше обращение принято. Мы скоро ответим.',
    supportHoursNote: 'График поддержки: Пн–Сб, 09:00–19:00 (время Ташкента). Все обращения регистрируются в системе.',
  },
  report: {
    title: 'Сообщить о проблеме',
    subtitle: 'Отправьте жалобу на некорректное объявление, качество товара или проблему с заказом.',
    guestFallbackName: 'Гость',
    typeLabel: 'Тип обращения',
    types: {
      product: 'Объявление о товаре',
      artisan: 'Магазин мастера',
      order: 'Проблема с заказом',
      other: 'Другой вопрос',
    },
    reasonLabel: 'Краткая причина',
    descriptionLabel: 'Подробное описание',
    submitButton: 'Отправить жалобу',
    sentMessage: 'Ваше сообщение отправлено администрации и поставлено в очередь на рассмотрение.',
  },
  notFound: {
    seoTitle: 'Страница не найдена (404)',
    heading: 'Страница не найдена',
    body: 'Запрошенная страница была перемещена или не существует.',
    homeButton: 'Вернуться на главную',
  },
};

export const infoPagesContent: Record<Language, InfoPagesLocaleContent> = {
  uz,
  en,
  ru,
};
