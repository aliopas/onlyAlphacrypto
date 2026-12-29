'use client';

import { useState } from 'react';

interface ExternalImageFieldProps {
    value: string;
    onChange: (next: string) => void;
    label?: string;
    hint?: string;
}

function isUsableUrl(value: string): boolean {
    if (!value) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
        return false;
    }
}

/**
 * Images are never stored on our server: the owner uploads the picture to a free
 * image host and pastes the direct link here. The field checks the link and shows
 * exactly what the site will render, so a broken link is caught before publish.
 */
export function ExternalImageField({ value, onChange, label = 'Cover image URL', hint }: ExternalImageFieldProps) {
    const [broken, setBroken] = useState(false);
    const valid = isUsableUrl(value);

    return (
        <div>
            <label className="block text-sm text-gray-400 mb-1">{label}</label>
            <input
                type="url"
                value={value}
                onChange={(event) => {
                    setBroken(false);
                    onChange(event.target.value);
                }}
                placeholder="https://res.cloudinary.com/…/analysis.png"
                className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
            />
            <p className="text-[11px] text-gray-600 mt-1">
                {hint ??
                    'Upload the image to a free host, then paste the direct image link here. Nothing is stored on our server.'}
            </p>

            {value && !valid && (
                <p className="text-[11px] text-red-400 mt-1">
                    That is not a usable link. It must start with https:// and point at the image itself, not the page around it.
                </p>
            )}

            {valid && (
                <div className="mt-2 border border-[#333] bg-[#0D0D0D] p-2">
                    {broken ? (
                        <p className="text-[11px] text-red-400">
                            The host did not return an image for this link. Open it in a new tab to check it is a direct image URL.
                        </p>
                    ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={value}
                            alt="Preview of the linked image"
                            className="max-h-40 w-auto"
                            onError={() => setBroken(true)}
                        />
                    )}
                </div>
            )}
        </div>
    );
}
