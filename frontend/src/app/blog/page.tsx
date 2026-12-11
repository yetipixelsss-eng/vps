'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { CmsPage } from '@/types/vps';

export default function BlogPage() {
  const [posts, setPosts] = useState<CmsPage[]>([]);

  useEffect(() => {
    apiFetch<CmsPage[]>('/cms/pages?pageType=blog')
      .then(setPosts)
      .catch(() => setPosts([]));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Blog &amp; Insights
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        India Sourcing Updates &amp; Industry Guides
      </h1>

      {posts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm text-slate-600">
          No published articles yet. Administrators can publish SEO blog posts via the VPS
          CRM Website CMS.
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {posts.map((post) => (
            <Link
              key={post.id}
              href={`/legal/${post.slug}`}
              className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-[#1E3A8A]"
            >
              <h2 className="text-lg font-bold text-[#0F172A]">{post.title}</h2>
              {post.summary && <p className="mt-2 text-sm text-slate-600">{post.summary}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
