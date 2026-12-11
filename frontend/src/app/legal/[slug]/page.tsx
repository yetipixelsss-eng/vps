'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { CmsPage } from '@/types/vps';

export default function LegalOrCmsPage() {
  const { slug } = useParams<{ slug: string }>();
  const [page, setPage] = useState<CmsPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CmsPage>(`/cms/pages/${slug}`)
      .then(setPage)
      .catch((e) => setError(e instanceof Error ? e.message : 'Page not found'));
  }, [slug]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-lg font-bold text-[#0F172A]">{error}</p>
        <Link href="/" className="mt-4 inline-block text-sm text-[#1E3A8A] underline">
          Return Home
        </Link>
      </div>
    );
  }

  if (!page) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-sm text-slate-500">Loading...</div>;
  }

  const body =
    typeof page.content?.body === 'string'
      ? page.content.body
      : JSON.stringify(page.content, null, 2);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        {page.page_type}
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">{page.title}</h1>
      {page.summary && <p className="mt-3 text-base text-slate-600">{page.summary}</p>}
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed whitespace-pre-line text-slate-700">
        {body}
      </div>
    </div>
  );
}
