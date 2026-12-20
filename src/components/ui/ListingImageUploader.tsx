import { ImagePlus, Loader2, Star, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { uploadMarketplaceFile } from '../../services/supabaseSync';
import { MAX_PRODUCT_IMAGES_COUNT, validateImageFileMetadata } from '../../utils/listingValidation';
import { CraftImage } from './CraftVisuals';

interface ListingImageUploaderProps {
  userId: string;
  images: string[];
  onChange: (nextImages: string[]) => void;
  error?: string;
  maxImages?: number;
}

export function ListingImageUploader({
  userId,
  images,
  onChange,
  error,
  maxImages = MAX_PRODUCT_IMAGES_COUNT,
}: ListingImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError('');

    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      setLocalError(`Ko'pi bilan ${maxImages} ta rasm yuklash mumkin.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remaining);
    if (fileList.length > remaining) {
      setLocalError(`Faqat yana ${remaining} ta rasm qo'shish mumkin (jami maks. ${maxImages} ta).`);
    }

    setUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (const file of files) {
        const metaErr = validateImageFileMetadata(file, 'product');
        if (metaErr) {
          setLocalError(metaErr);
          continue;
        }
        const res = await uploadMarketplaceFile('product-images', userId, file);
        if (res.publicUrl) {
          uploadedUrls.push(res.publicUrl);
        }
      }
      if (uploadedUrls.length > 0) {
        onChange([...images, ...uploadedUrls].slice(0, maxImages));
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Rasm yuklashda xatolik yuz berdi');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleMakeCover = (index: number) => {
    if (index <= 0 || index >= images.length) return;
    const next = [...images];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    onChange(next);
  };

  const handleRemove = (index: number) => {
    onChange(images.filter((_, idx) => idx !== index));
  };

  const combinedError = localError || error;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[#14171d] dark:text-[#f4f4f0]">
          Mahsulot rasmlari (1–{maxImages} ta, har biri maks. 5 MB)
        </label>
        <span className="font-mono-tabular text-xs text-[#525866] dark:text-[#a1a7b3]">
          {images.length} / {maxImages}
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        aria-label="Mahsulot rasmlarini yuklash"
        className={`cursor-pointer rounded-md border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? 'border-[#1d4e89] bg-[#eef4fb] dark:bg-[#162233]'
            : 'border-[#d6d1c6] bg-[#faf9f6] hover:border-[#1d4e89] dark:border-[#2e3440] dark:bg-[#101216]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-2">
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-[#1d4e89]" />
          ) : (
            <UploadCloud className="h-6 w-6 text-[#1d4e89] dark:text-[#7db3f5]" />
          )}
          <p className="text-sm font-medium text-[#14171d] dark:text-[#f4f4f0]">
            {uploading
              ? 'Rasmlar yuklanmoqda...'
              : 'Rasmlarni bu yerga tashlang yoki kompyuterdan tanlang'}
          </p>
          <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
            JPG, JPEG, PNG yoki WEBP · Birinchi rasm asosiy muqova sifatida ko'rsatiladi
          </p>
        </div>
      </div>

      {combinedError && (
        <p className="text-xs font-medium text-[#b91c1c] dark:text-[#f87171]">{combinedError}</p>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {images.map((src, idx) => (
            <div
              key={`${src.slice(0, 32)}-${idx}`}
              className={`group relative rounded-md overflow-hidden border bg-white dark:bg-[#171a20] ${
                idx === 0
                  ? 'border-[#1d4e89] ring-1 ring-[#1d4e89]'
                  : 'border-[#e4e2da] dark:border-[#272c36]'
              }`}
            >
              <div className="aspect-square bg-[#f3f2ee] dark:bg-[#1e222a]">
                <CraftImage
                  src={src}
                  alt={`Yuklangan mahsulot rasmi (${idx + 1}/${images.length})`}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                {idx === 0 ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1d4e89] dark:text-[#7db3f5]">
                    <Star className="h-3 w-3 fill-current" />
                    Asosiy
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMakeCover(idx)}
                    className="inline-flex items-center gap-1 font-medium text-[#525866] hover:text-[#1d4e89] dark:text-[#a1a7b3] dark:hover:text-[#7db3f5]"
                  >
                    <ImagePlus className="h-3 w-3" />
                    Asosiy qilish
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Rasmni o'chirish (${idx + 1})`}
                  className="rounded p-1 text-[#b91c1c] hover:bg-rose-50 dark:text-[#f87171] dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
