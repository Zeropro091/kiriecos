import React, { useEffect } from 'react';

export const NotFound: React.FC = () => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Halaman tidak ditemukan — KIRI PROJECT';
    let meta = document.head.querySelector('meta[name="robots"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    const previous = meta.getAttribute('content');
    meta.setAttribute('content', 'noindex, nofollow');
    return () => {
      document.title = previousTitle;
      if (created) meta?.remove();
      else if (previous) meta.setAttribute('content', previous);
    };
  }, []);

  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
      <p className="font-serif text-5xl font-bold text-foreground">404</p>
      <h1 className="font-serif text-2xl font-bold text-foreground">Halaman tidak ditemukan</h1>
      <p className="text-sm text-muted-foreground">
        Alamat yang Anda buka tidak ada di KIRI PROJECT. Periksa tautannya atau kembali ke beranda.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <a
          href="/"
          className="px-6 py-2.5 rounded-xl bg-granite-900 text-white dark:bg-olive-500 dark:text-granite-950 text-xs font-bold"
        >
          Ke Beranda
        </a>
        <a
          href="/direktori"
          className="px-6 py-2.5 rounded-xl border border-border text-xs font-bold text-foreground hover:bg-muted transition-colors"
        >
          Buka Direktori
        </a>
      </div>
    </div>
  );
};
