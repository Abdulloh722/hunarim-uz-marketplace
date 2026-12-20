import { Link } from 'react-router-dom';
import { PublicLayout } from '../layout/PublicLayout';
import { SeoHead } from './SeoHead';

export function AccessDeniedView() {
  return (
    <PublicLayout>
      <SeoHead title="Ruxsat yo'q" noIndex />
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center space-y-4">
        <p className="font-mono-tabular text-xs font-semibold text-[#b91c1c] dark:text-[#f87171]">
          403
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#14171d] dark:text-[#f4f4f0]">
          Ruxsat yo'q
        </h1>
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">
          Ushbu bo'limga kirish huquqiga ega emassiz.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-md bg-[#1d4e89] hover:bg-[#153b68] text-white text-xs font-medium"
          >
            Bosh sahifaga qaytish
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
