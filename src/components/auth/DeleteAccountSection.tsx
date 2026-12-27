import { useState } from 'react';
import { marketplaceService } from '../../services/marketplaceService';

interface DeleteAccountSectionProps {
  role: 'customer' | 'artisan';
}

export function DeleteAccountSection({ role }: DeleteAccountSectionProps) {
  const [showModal, setShowModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [confirmCatalogLoss, setConfirmCatalogLoss] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isArtisan = role === 'artisan';
  const isTextValid = confirmText.trim().toUpperCase() === "O'CHIRISH";
  const canSubmit = !isDeleting && isTextValid && (!isArtisan || confirmCatalogLoss);

  const handleOpen = () => {
    setError(null);
    setConfirmText('');
    setConfirmCatalogLoss(false);
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!canSubmit) return;
    setIsDeleting(true);
    setError(null);
    try {
      await marketplaceService.deleteAccount();
      window.location.href = '/';
    } catch (err) {
      setError(err instanceof Error ? err.message : "Profilni o'chirib bo'lmadi.");
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="mt-6 pt-5 border-t border-red-500/30 space-y-2">
        <p className="text-xs font-semibold text-red-400">Xavfli zona</p>
        <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
          {isArtisan
            ? "Akkaunt o'chirilsa, do'koningiz, barcha mahsulotlaringiz va kirish huquqingiz qaytarib bo'lmaydigan tarzda o'chiriladi."
            : "Profil o'chirilsa, hisobingiz va kirish huquqingiz qaytarib bo'lmaydigan tarzda o'chiriladi."}
        </p>
        <button
          type="button"
          onClick={handleOpen}
          className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700"
        >
          {isArtisan ? "Akkaunt va do'konni o'chirish" : "Profilni o'chirish"}
        </button>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#272c36] bg-[#171a20] p-6 text-white space-y-3">
            <h4 className="text-lg font-semibold">
              {isArtisan ? "Akkaunt va mahsulotlarni o'chirasizmi?" : "Profilni rostdan o'chirasizmi?"}
            </h4>
            <p className="text-xs text-[#a1a7b3]">
              {isArtisan
                ? "Bu amal do'koningizni, barcha e'lon/mahsulotlaringizni va Auth hisobingizni o'chiradi."
                : "Bu amal hisobingizni qaytarib bo'lmaydigan tarzda o'chiradi."}
            </p>

            {isArtisan && (
              <label className="flex items-start gap-2 pt-1 text-xs text-[#e4e2da] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmCatalogLoss}
                  onChange={(e) => setConfirmCatalogLoss(e.target.checked)}
                  className="mt-0.5 accent-red-600"
                />
                <span>
                  Barcha mahsulotlarim, e'lonlarim va do'konim ham butunlay o'chishini tasdiqlayman.
                </span>
              </label>
            )}

            <p className="text-xs text-[#a1a7b3]">
              Tasdiqlash uchun pastga <strong>O&apos;CHIRISH</strong> deb yozing.
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="O'CHIRISH"
              className="w-full min-h-10 px-3 rounded-md bg-[#101216] border border-[#272c36] text-sm text-white outline-none focus:border-red-500"
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-md border border-[#272c36] text-xs text-[#a1a7b3] hover:bg-[#222731]"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleDelete}
                className="px-4 py-2 rounded-md bg-red-600 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40"
              >
                {isDeleting ? "O'chirilmoqda..." : "Butunlay o'chirish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
