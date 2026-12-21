import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '../../components/layout/PublicLayout';
import { SeoHead } from '../../components/ui/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceService } from '../../services/marketplaceService';
import type { ReportItem } from '../../types/marketplace';

function InfoShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <PublicLayout>
      <SeoHead title={title} description={subtitle} />
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold">{title}</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-2">{subtitle}</p>
        </div>
        <div className="p-6 sm:p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-5 text-sm leading-relaxed">
          {children}
        </div>
      </div>
    </PublicLayout>
  );
}

export function AboutPage() {
  return (
    <InfoShell
      title="Hunarim.uz haqida"
      subtitle="O'zbekiston qo'l mehnati merosini raqamli tijorat bilan bog'laydigan mustaqil savdo maydoni."
    >
      <p>
        Hunarim.uz Rishton kulollari, Marg'ilon ipak to'quvchilari, Buxoro kashtachilari, Chust temirchilari va Samarqand yog'och o'ymakorlariga o'z mahsulotlarini vositachilarsiz, adolatli narxda xaridorlarga yetkazish imkoniyatini beradi.
      </p>
      <p>
        Har bir usta ro'yxatdan o'tish jarayonida hujjat tekshiruvidan o'tadi va xaridorlar buyurtma holatini shaxsiy kabinet orqali kuzatib borishi mumkin.
      </p>
    </InfoShell>
  );
}

export function HowItWorksPage() {
  return (
    <InfoShell
      title="Hunarim.uz qanday ishlaydi"
      subtitle="Xaridorlar va hunarmandlar uchun sodda, shaffof savdo jarayoni."
    >
      <ol className="space-y-4 list-decimal pl-5">
        <li>
          <strong>Mahsulotni tanlang:</strong> Kategoriya, hudud va narx bo'yicha qidirib, o'zingizga yoqqan qo'l mehnati buyumini savatga qo'shing.
        </li>
        <li>
          <strong>Bir nechta ustadan yagona buyurtma:</strong> Savatda turli ustalarning buyumlari bo'lsa, tizim har bir ustaxona uchun alohida kuzatiladigan buyurtma yaratadi.
        </li>
        <li>
          <strong>Usta tayyorlaydi va jo'natadi:</strong> Hunarmand buyurtmani tasdiqlaydi, xavfsiz qadoqlaydi va yetkazib berish holatini yangilaydi.
        </li>
        <li>
          <strong>Qabul qiling va baholang:</strong> Buyurtma qo'lingizga yetib borgach, ustaga halol sharh qoldiring.
        </li>
      </ol>
    </InfoShell>
  );
}

export function SellerGuidePage() {
  return (
    <InfoShell
      title="Hunarmandlar uchun qo'llanma"
      subtitle="Do'kon ochish, tasdiqlashdan o'tish va mahsulotlarni muvaffaqiyatli sotish bo'yicha tavsiyalar."
    >
      <p>1. Ro'yxatdan o'tishda «Hunarmand» turini tanlang va ustaxona ma'lumotlarini to'ldiring.</p>
      <p>2. «Tasdiqlash» bo'limida hunarmandlik guvohnomasi yoki YTT hujjatini yuboring — ma'muriyat 24 soat ichida ko'rib chiqadi.</p>
      <p>3. Aniq va tabiiy yorug'likda olingan mahsulot suratlarini, materiallar hamda tayyorlash muddatini ko'rsating.</p>
      <Link to="/register?role=artisan" className="inline-block px-4 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
        Hunarmand sifatida boshlash
      </Link>
    </InfoShell>
  );
}

export function BuyerGuidePage() {
  return (
    <InfoShell
      title="Xaridorlar uchun qo'llanma"
      subtitle="Xavfsiz xarid qilish, yetkazib berish va qaytarish shartlari."
    >
      <p>1. Har bir mahsulot sahifasida uning o'lchami, materiali va tayyorlash muddati batafsil ko'rsatilgan.</p>
      <p>2. Savol tug'ilsa, mahsulot sahifasidagi «Ustaga yozish» tugmasi orqali bevosita hunarmand bilan bog'lanishingiz mumkin.</p>
      <p>3. Buyurtmani tasdiqlash bosqichigacha Shaxsiy kabinetdan bekor qilish imkoniyati mavjud.</p>
    </InfoShell>
  );
}

export function FaqPage() {
  return (
    <InfoShell
      title="Ko'p beriladigan savollar"
      subtitle="Yetkazib berish, to'lovlar va qo'l mehnati kafolati haqida savollarga javoblar."
    >
      <div className="space-y-4">
        <div>
          <h2 className="font-semibold">Yetkazib berish necha kun davom etadi?</h2>
          <p className="text-[#525866] dark:text-[#a1a7b3] mt-1">Tayyor mahsulotlar odatda O'zbekiston bo'ylab 2–5 ish kunida yetkaziladi.</p>
        </div>
        <div>
          <h2 className="font-semibold">Barcha mahsulotlar haqiqiy qo'l mehnatimi?</h2>
          <p className="text-[#525866] dark:text-[#a1a7b3] mt-1">Ha, barcha hunarmandlar ro'yxatdan o'tishda hujjat va ustaxona tekshiruvidan o'tadi.</p>
        </div>
        <div>
          <h2 className="font-semibold">Qanday to'lov usullari qo'llab-quvvatlanadi?</h2>
          <p className="text-[#525866] dark:text-[#a1a7b3] mt-1">Click, Payme (test rejimi), karta orqali o'tkazma va yetkazib berishda naqd to'lov mavjud.</p>
        </div>
      </div>
    </InfoShell>
  );
}

export function HelpPage() {
  return (
    <InfoShell title="Yordam markazi" subtitle="Buyurtma yoki hisob bilan bog'liq yordam olish">
      <p>Agar buyurtmangiz, to'lovingiz yoki ustaxona profilingiz bo'yicha yordam kerak bo'lsa, quyidagi bo'limlardan foydalaning:</p>
      <div className="flex flex-wrap gap-3">
        <Link to="/contact" className="px-4 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
          Qo'llab-quvvatlashga murojaat
        </Link>
        <Link to="/report" className="px-4 py-2.5 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium">
          Muammo haqida xabar berish
        </Link>
      </div>
    </InfoShell>
  );
}

export function TermsPage() {
  return (
    <InfoShell title="Foydalanish shartlari" subtitle="Hunarim.uz savdo maydonidan foydalanish qoidalari">
      <p>Platformada faqat qonuniy va asl qo'l mehnati mahsulotlari sotilishiga ruxsat beriladi. Xaridorlar va sotuvchilar o'zaro muloqotda odob-axloq qoidalariga rioya qilishlari shart.</p>
      <p>Ma'muriyat qoidalarni buzgan e'lonlarni o'chirish yoki hisoblarni vaqtincha to'xtatish huquqini o'zida saqlab qoladi.</p>
    </InfoShell>
  );
}

export function PrivacyPage() {
  return (
    <InfoShell title="Maxfiylik siyosati" subtitle="Shaxsiy ma'lumotlarni himoyalash va saqlash tartibi">
      <p>Foydalanuvchilarning telefon raqamlari, yetkazib berish manzillari va hunarmand tasdiqlash hujjatlari maxfiy saqlanadi hamda uchinchi shaxslarga berilmaydi.</p>
      <p>Hunarmand tasdiqlash hujjatlari faqat ma'muriyat tekshiruvi uchun yopiq omborda saqlanadi.</p>
    </InfoShell>
  );
}

export function ContactPage() {
  const { user } = useAuth();
  const { refreshData } = useMarketplace();
  const [name, setName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) return;
    marketplaceService.submitSupportTicket({
      userId: user?.id,
      name,
      email,
      subject,
      message,
    });
    refreshData();
    setSent(true);
    setSubject('');
    setMessage('');
  };

  return (
    <InfoShell title="Aloqa" subtitle="Savol va takliflaringizni yuboring — qo'llab-quvvatlash jamoamiz javob beradi.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-medium mb-1">Ismingiz</label>
            <input id="contact-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-medium mb-1">Email</label>
            <input id="contact-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
          </div>
        </div>
        <div>
          <label htmlFor="contact-subject" className="block text-xs font-medium mb-1">Mavzu</label>
          <input id="contact-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
        </div>
        <div>
          <label htmlFor="contact-message" className="block text-xs font-medium mb-1">Xabar matni</label>
          <textarea id="contact-message" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
        </div>
        {sent && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">Murojaatingiz qabul qilindi. Tez orada javob beramiz.</p>}
        <button type="submit" className="px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
          Yuborish
        </button>
      </form>
    </InfoShell>
  );
}

export function ReportPage() {
  const { user } = useAuth();
  const { refreshData } = useMarketplace();
  const [targetType, setTargetType] = useState<ReportItem['targetType']>('product');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !description.trim()) return;
    marketplaceService.submitReport({
      reporterId: user?.id,
      reporterName: user?.fullName ?? 'Mehmon foydalanuvchi',
      targetType,
      reason,
      description,
    });
    refreshData();
    setSubmitted(true);
    setReason('');
    setDescription('');
  };

  return (
    <InfoShell title="Muammo haqida xabar berish" subtitle="Noto'g'ri e'lon yoki xizmat sifati bo'yicha shikoyat yuboring.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="report-type" className="block text-xs font-medium mb-1">Shikoyat turi</label>
          <select id="report-type" value={targetType} onChange={(e) => setTargetType(e.target.value as ReportItem['targetType'])} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]">
            <option value="product">Mahsulot e'loni</option>
            <option value="artisan">Hunarmand do'koni</option>
            <option value="order">Buyurtma muammosi</option>
            <option value="other">Boshqa masala</option>
          </select>
        </div>
        <div>
          <label htmlFor="report-reason" className="block text-xs font-medium mb-1">Qisqacha sabab</label>
          <input id="report-reason" required value={reason} onChange={(e) => setReason(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
        </div>
        <div>
          <label htmlFor="report-desc" className="block text-xs font-medium mb-1">Batafsil izoh</label>
          <textarea id="report-desc" rows={4} required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36]" />
        </div>
        {submitted && <p className="text-xs text-[#15803d] dark:text-[#4ade80]">Xabaringiz ma'muriyatga yuborildi.</p>}
        <button type="submit" className="px-5 py-2.5 min-h-10 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
          Xabar yuborish
        </button>
      </form>
    </InfoShell>
  );
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <SeoHead title="Sahifa topilmadi (404)" />
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="font-mono-tabular text-sm text-[#525866] dark:text-[#a1a7b3]">404</p>
        <h1 className="font-display text-4xl font-semibold">Sahifa topilmadi</h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
          Siz qidirgan sahifa ko'chirilgan yoki mavjud emas.
        </p>
        <Link to="/" className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
          Bosh sahifaga qaytish
        </Link>
      </div>
    </PublicLayout>
  );
}
