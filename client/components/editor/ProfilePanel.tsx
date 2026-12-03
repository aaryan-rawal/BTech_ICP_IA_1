'use client';

import React from 'react';
import type { PortfolioData } from '@shared/types';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface ProfilePanelProps {
  portfolio: PortfolioData;
  onChange: (updater: (prev: PortfolioData) => PortfolioData) => void;
}

export function ProfilePanel({ portfolio, onChange }: ProfilePanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300">
          Display Name
        </label>
        <Input
          id="prof-name"
          value={portfolio.profile.name}
          onChange={(e) => {
            const val = e.target.value;
            onChange((prev) => ({ ...prev, profile: { ...prev.profile, name: val } }));
          }}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="prof-headline" className="block text-xs font-medium text-slate-300">
            Headline
          </label>
          {portfolio.headline.isEdited && <Badge variant="neutral">Edited</Badge>}
        </div>
        <Input
          id="prof-headline"
          value={portfolio.headline.value}
          placeholder="Full-Stack Engineer building developer tools"
          onChange={(e) => {
            const val = e.target.value;
            onChange((prev) => ({
              ...prev,
              headline: { value: val, isEdited: true },
            }));
          }}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-300">
            Bio
          </label>
          {portfolio.bio.isEdited && <Badge variant="neutral">Edited</Badge>}
        </div>
        <textarea
          id="prof-bio"
          rows={4}
          value={portfolio.bio.value}
          onChange={(e) => {
            const val = e.target.value;
            onChange((prev) => ({
              ...prev,
              bio: { value: val, isEdited: true },
            }));
          }}
          className="w-full rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-2 text-sm text-[#E6E8EE] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        />
        <p className="text-[11px] text-slate-400">
          Manually edited fields stay protected when you sync new data from GitHub.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="prof-location" className="block text-xs font-medium text-slate-300">
            Location
          </label>
          <Input
            id="prof-location"
            value={portfolio.profile.location || ''}
            placeholder="Bengaluru, IN"
            onChange={(e) => {
              const val = e.target.value;
              onChange((prev) => ({ ...prev, profile: { ...prev.profile, location: val } }));
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-blog" className="block text-xs font-medium text-slate-300">
            Website / Blog
          </label>
          <Input
            id="prof-blog"
            value={portfolio.profile.blog || ''}
            placeholder="https://example.dev"
            onChange={(e) => {
              const val = e.target.value;
              onChange((prev) => ({ ...prev, profile: { ...prev.profile, blog: val } }));
            }}
          />
        </div>
      </div>
    </div>
  );
}
