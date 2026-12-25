'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';

interface EditionRow {
    id: number;
    weekLabel: string | null;
    title: string | null;
    slug: string | null;
    status: string;
    createdBy: string | null;
    publishedAt: string | null;
    updatedAt: string | null;
}

interface SeoMeta {
    metaTitle: string;
    metaDescription: string;
    seoKeywords: string[];
}

const SECTION_LABELS: Array<{ key: string; label: string; hint: string }> = [
    { key: 'overview', label: 'Overview', hint: 'What moved the market this week' },
    { key: 'btcCorrelation', label: 'BTC correlation', hint: 'How alts tracked BTC' },
    { key: 'liquidity', label: 'Liquidity', hint: 'Order books, flows, stablecoin supply' },
    { key: 'newsSensitivity', label: 'News sensitivity', hint: 'Which headlines mattered' },
    { key: 'geopolitics', label: 'Geopolitics', hint: 'Macro and policy drivers' },
    { key: 'thisWeek', label: 'This week', hint: 'What to watch next' },
    { key: 'outlook', label: 'Outlook', hint: 'Structural view, no price calls' },
    { key: 'faq', label: 'FAQ', hint: 'Questions and answers, one per line as Q: / A:' },
];

const EMPTY_SEO: SeoMeta = { metaTitle: '', metaDescription: '', seoKeywords: [] };

export function ManualEditionEditor() {
    const { fetchWithAuth } = useAdminAuth();

    const [editions, setEditions] = useState<EditionRow[]>([]);
    const [listError, setListError] = useState<string | null>(null);
    const [loadingList, setLoadingList] = useState(true);

    const [editingId, setEditingId] = useState<number | null>(null);
    const [title, setTitle] = useState('');
    const [slug, setSlug] = useState('');
    const [weekLabel, setWeekLabel] = useState('');
    const [coverImageUrl, setCoverImageUrl] = useState('');
    const [sections, setSections] = useState<Record<string, string>>({});
    const [seo, setSeo] = useState<SeoMeta>(EMPTY_SEO);
    const [keywordsText, setKeywordsText] = useState('');
    const [status, setStatus] = useState<string>('draft');

    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [publishing, setPublishing] = useState(false);
    const [confirmPublish, setConfirmPublish] = useState(false);

    const fetchEditions = useCallback(async () => {
        setLoadingList(true);
        setListError(null);
        try {
            const response = await fetchWithAuth('/admin/market-context/snapshots?kind=weekly&limit=50');
            if (!response.ok) {
                const data = await response.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Failed to load editions (HTTP ${response.status})`);
            }
            const data = (await response.json()) as { snapshots: EditionRow[] };
            setEditions(data.snapshots ?? []);
        } catch (err) {
            setListError(err instanceof Error ? err.message : 'Failed to load editions');
        } finally {
            setLoadingList(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => {
        void fetchEditions();
    }, [fetchEditions]);

    const resetForm = () => {
        setEditingId(null);
        setTitle('');
        setSlug('');
        setWeekLabel('');
        setCoverImageUrl('');
        setSections({});
        setSeo(EMPTY_SEO);
        setKeywordsText('');
        setStatus('draft');
        setMessage(null);
        setError(null);
        setConfirmPublish(false);
    };

    const loadEdition = async (id: number) => {
        setError(null);
        setMessage(null);
        setConfirmPublish(false);
        try {
            const response = await fetchWithAuth(`/admin/market-context/snapshots/${id}`);
            if (!response.ok) {
                const data = await response.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Failed to load edition (HTTP ${response.status})`);
            }
            const data = (await response.json()) as {
                snapshot: {
                    id: number;
                    title: string | null;
                    slug: string | null;
                    weekLabel: string | null;
                    coverImageUrl: string | null;
                    status: string;
                    sections: Record<string, { content?: string }>;
                    seoMeta: SeoMeta | null;
                };
            };
            const snap = data.snapshot;
            setEditingId(snap.id);
            setTitle(snap.title ?? '');
            setSlug(snap.slug ?? '');
            setWeekLabel(snap.weekLabel ?? '');
            setCoverImageUrl(snap.coverImageUrl ?? '');
            setStatus(snap.status);
            const nextSections: Record<string, string> = {};
            for (const { key } of SECTION_LABELS) {
                nextSections[key] = snap.sections?.[key]?.content ?? '';
            }
            setSections(nextSections);
            setSeo(snap.seoMeta ?? EMPTY_SEO);
            setKeywordsText((snap.seoMeta?.seoKeywords ?? []).join(', '));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load edition');
        }
    };

    const save = async (): Promise<number | null> => {
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const payload = {
                title: title.trim(),
                slug: slug.trim() || undefined,
                weekLabel: weekLabel.trim() || undefined,
                coverImageUrl: coverImageUrl.trim() || undefined,
                sections: Object.fromEntries(
                    SECTION_LABELS
                        .filter(({ key }) => (sections[key] ?? '').trim().length > 0)
                        .map(({ key }) => [key, { content: sections[key] }])
                ),
                seoMeta: {
                    metaTitle: seo.metaTitle.trim(),
                    metaDescription: seo.metaDescription.trim(),
                    seoKeywords: keywordsText
                        .split(',')
                        .map((k) => k.trim())
                        .filter((k) => k.length > 0),
                },
            };

            const response = await fetchWithAuth(
                editingId ? `/admin/market-context/snapshots/${editingId}` : '/admin/market-context/snapshots',
                {
                    method: editingId ? 'PATCH' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                }
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({} as { error?: string; details?: string[] }));
                const detail = data.details?.length ? `: ${data.details.join('; ')}` : '';
                throw new Error(`${data.error || `Save failed (HTTP ${response.status})`}${detail}`);
            }

            const data = (await response.json()) as { snapshot: { id: number; status: string } };
            setEditingId(data.snapshot.id);
            setStatus(data.snapshot.status);
            setMessage(editingId ? 'Draft updated.' : 'Draft created. It is not visible on the site until you publish it.');
            void fetchEditions();
            return data.snapshot.id;
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Save failed');
            return null;
        } finally {
            setSaving(false);
        }
    };

    const publish = async () => {
        let id = editingId;
        if (!id) {
            id = await save();
            if (!id) return;
        }
        setPublishing(true);
        setError(null);
        try {
            const response = await fetchWithAuth(`/admin/market-context/snapshots/${id}/publish`, { method: 'PATCH' });
            if (!response.ok) {
                const data = await response.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Publish failed (HTTP ${response.status})`);
            }
            setStatus('published');
            setMessage('Published. This edition is now the featured Market Context on /blog/market-context.');
            setConfirmPublish(false);
            void fetchEditions();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Publish failed');
        } finally {
            setPublishing(false);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1">
                <div className="bg-[#0A0A0A] border border-[#333] p-4 rounded">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="text-sm font-semibold">Editions</h2>
                        <button
                            type="button"
                            onClick={resetForm}
                            className="px-3 py-1 bg-blue-700 text-white rounded text-xs hover:bg-blue-600"
                        >
                            New edition
                        </button>
                    </div>
                    {listError && <p className="text-red-400 text-xs mb-2">{listError}</p>}
                    {loadingList ? (
                        <p className="text-gray-500 text-sm">Loading...</p>
                    ) : editions.length === 0 ? (
                        <p className="text-gray-500 text-sm">No editions yet.</p>
                    ) : (
                        <ul className="space-y-2">
                            {editions.map((row) => (
                                <li key={row.id} className="border border-[#222] rounded p-2">
                                    <button
                                        type="button"
                                        onClick={() => void loadEdition(row.id)}
                                        className="text-left w-full"
                                    >
                                        <p className="text-sm text-gray-200 truncate">
                                            {row.title || row.weekLabel || `Edition ${row.id}`}
                                        </p>
                                        <p className="text-[11px] font-mono text-gray-500">
                                            {row.status} · {row.weekLabel || 'no week'} · {row.createdBy || 'unknown'}
                                        </p>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            <div className="lg:col-span-2">
                <div className="bg-[#0A0A0A] border border-[#333] p-4 rounded">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-sm font-semibold">
                            {editingId ? `Editing edition #${editingId}` : 'New manual edition'}
                        </h2>
                        <span className="text-[11px] font-mono text-gray-500">{status}</span>
                    </div>

                    {message && (
                        <div className="mb-3 p-3 bg-blue-900/20 border border-blue-900/50 rounded text-blue-300 text-sm">{message}</div>
                    )}
                    {error && (
                        <div className="mb-3 p-3 bg-red-900/20 border border-red-900/50 rounded text-red-300 text-sm">{error}</div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                        <div className="md:col-span-2">
                            <label className="block text-sm text-gray-400 mb-1">Title</label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Crypto market this week: liquidity tightens"
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Week label</label>
                            <input
                                type="text"
                                value={weekLabel}
                                onChange={(e) => setWeekLabel(e.target.value)}
                                placeholder="2026-W52"
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">
                                Slug <span className="text-gray-600">(reserved, not a live URL yet)</span>
                            </label>
                            <input
                                type="text"
                                value={slug}
                                onChange={(e) => setSlug(e.target.value)}
                                placeholder="crypto-market-this-week"
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm text-gray-400 mb-1">Cover image URL</label>
                            <input
                                type="url"
                                value={coverImageUrl}
                                onChange={(e) => setCoverImageUrl(e.target.value)}
                                placeholder="https://..."
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
                            />
                            <p className="text-[11px] text-gray-600 mt-1">
                                Used as the social share image. An upload field can replace this later without changing anything else.
                            </p>
                        </div>
                    </div>

                    <h3 className="text-sm font-semibold mb-2">Sections</h3>
                    <div className="space-y-3 mb-4">
                        {SECTION_LABELS.map(({ key, label, hint }) => (
                            <div key={key}>
                                <label className="block text-sm text-gray-400 mb-1">
                                    {label} <span className="text-gray-600">— {hint}</span>
                                </label>
                                <textarea
                                    value={sections[key] ?? ''}
                                    onChange={(e) => setSections((prev) => ({ ...prev, [key]: e.target.value }))}
                                    rows={4}
                                    className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white text-sm"
                                />
                            </div>
                        ))}
                    </div>

                    <h3 className="text-sm font-semibold mb-2">SEO</h3>
                    <div className="grid grid-cols-1 gap-3 mb-4">
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Meta title <span className="text-gray-600">(max 70)</span></label>
                            <input
                                type="text"
                                value={seo.metaTitle}
                                onChange={(e) => setSeo((s) => ({ ...s, metaTitle: e.target.value }))}
                                maxLength={70}
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Meta description <span className="text-gray-600">(max 200)</span></label>
                            <textarea
                                value={seo.metaDescription}
                                onChange={(e) => setSeo((s) => ({ ...s, metaDescription: e.target.value }))}
                                maxLength={200}
                                rows={3}
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-400 mb-1">Keywords <span className="text-gray-600">(comma separated, max 15)</span></label>
                            <input
                                type="text"
                                value={keywordsText}
                                onChange={(e) => setKeywordsText(e.target.value)}
                                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => void save()}
                            disabled={saving || publishing || status === 'archived'}
                            className="px-4 py-2 bg-[#1a1a1a] text-gray-200 rounded hover:bg-[#2a2a2a] text-sm disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : editingId ? 'Save changes' : 'Save draft'}
                        </button>
                        <button
                            type="button"
                            onClick={() => setConfirmPublish(true)}
                            disabled={saving || publishing || status === 'published' || status === 'archived'}
                            className="px-4 py-2 bg-blue-700 text-white rounded hover:bg-blue-600 text-sm disabled:opacity-50"
                        >
                            {status === 'published' ? 'Published' : 'Publish'}
                        </button>
                    </div>

                    {confirmPublish && (
                        <div className="mt-3 border border-[#333] bg-[#0D0D0D] rounded p-4">
                            <p className="text-sm text-gray-200 font-semibold mb-2">Publish this edition?</p>
                            <p className="text-sm text-gray-400 mb-3">
                                It becomes the featured edition on /blog/market-context and on the home page,
                                so the current AI weekly stops being the latest edition. That AI edition stays
                                published and can be brought back by publishing it again. Unpublish or archive
                                this one to reverse it.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => void publish()}
                                    disabled={publishing}
                                    className="px-4 py-2 bg-blue-700 text-white rounded hover:bg-blue-600 text-sm disabled:opacity-50"
                                >
                                    {publishing ? 'Publishing...' : 'Yes, publish'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmPublish(false)}
                                    disabled={publishing}
                                    className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 text-sm disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
