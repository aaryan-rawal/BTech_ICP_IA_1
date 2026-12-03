'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { PortfolioData, Section, SectionItem } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface SectionsPanelProps {
  portfolio: PortfolioData;
  onChange: (updater: (prev: PortfolioData) => PortfolioData) => void;
}

const SECTION_TYPES: Section['type'][] = [
  'EXPERIENCE',
  'EDUCATION',
  'ACHIEVEMENT',
  'SKILLS',
  'LINKS',
];

export function SectionsPanel({ portfolio, onChange }: SectionsPanelProps) {
  const [newSectionType, setNewSectionType] = useState<Section['type']>('EXPERIENCE');

  const addSection = () => {
    const exists = portfolio.sections.some((s) => s.type === newSectionType);
    if (exists) return;

    const nextSection: Section = {
      type: newSectionType,
      items: [{ title: 'New Entry', subtitle: '', startDate: '', endDate: '', description: '' }],
    };
    onChange((prev) => ({
      ...prev,
      sections: [...prev.sections, nextSection],
    }));
  };

  const addItem = (sectionIdx: number) => {
    onChange((prev) => {
      const sections = [...prev.sections];
      const target = sections[sectionIdx];
      sections[sectionIdx] = {
        ...target,
        items: [
          ...target.items,
          { title: 'Untitled Item', subtitle: '', startDate: '', endDate: '', description: '' },
        ],
      };
      return { ...prev, sections };
    });
  };

  const updateItem = (sectionIdx: number, itemIdx: number, patch: Partial<SectionItem>) => {
    onChange((prev) => {
      const sections = [...prev.sections];
      const items = [...sections[sectionIdx].items];
      items[itemIdx] = { ...items[itemIdx], ...patch };
      sections[sectionIdx] = { ...sections[sectionIdx], items };
      return { ...prev, sections };
    });
  };

  const removeItem = (sectionIdx: number, itemIdx: number) => {
    onChange((prev) => {
      const sections = [...prev.sections];
      const items = sections[sectionIdx].items.filter((_, i) => i !== itemIdx);
      sections[sectionIdx] = { ...sections[sectionIdx], items };
      return { ...prev, sections };
    });
  };

  const removeSection = (sectionIdx: number) => {
    onChange((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== sectionIdx),
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <select
          value={newSectionType}
          onChange={(e) => setNewSectionType(e.target.value as Section['type'])}
          aria-label="Select section type"
          className="flex-1 rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-2 text-xs text-[#E6E8EE] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        >
          {SECTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
        <Button type="button" size="sm" onClick={addSection} className="gap-1 shrink-0">
          <Plus className="h-4 w-4" />
          Add Section
        </Button>
      </div>

      {portfolio.sections.length === 0 && (
        <p className="text-xs text-slate-400 rounded-lg border border-dashed border-slate-800 p-4 text-center">
          No extra sections yet. Add Experience, Education, Achievements, Skills, or Links above.
        </p>
      )}

      <div className="space-y-4">
        {portfolio.sections.map((section, sIdx) => (
          <div
            key={`${section.type}-${sIdx}`}
            className="rounded-lg border border-slate-800 bg-[#0B0D12] p-3 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-[#A3E635]">
                {section.type}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => addItem(sIdx)}
                  className="text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Item
                </Button>
                <button
                  type="button"
                  onClick={() => removeSection(sIdx)}
                  aria-label={`Remove ${section.type} section`}
                  className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {section.items.map((item, iIdx) => (
                <div
                  key={iIdx}
                  className="rounded-md border border-slate-800/80 bg-[#151922] p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      value={item.title}
                      placeholder="Title (e.g. Senior Engineer)"
                      onChange={(e) => updateItem(sIdx, iIdx, { title: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(sIdx, iIdx)}
                      aria-label="Remove item"
                      className="p-1.5 text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      value={item.subtitle || ''}
                      placeholder="Subtitle / Org"
                      onChange={(e) => updateItem(sIdx, iIdx, { subtitle: e.target.value })}
                    />
                    <Input
                      value={item.url || ''}
                      placeholder="URL (https://...)"
                      onChange={(e) => updateItem(sIdx, iIdx, { url: e.target.value })}
                    />
                    <Input
                      value={item.startDate || ''}
                      placeholder="Start (e.g. 2023-01)"
                      onChange={(e) => updateItem(sIdx, iIdx, { startDate: e.target.value })}
                    />
                    <Input
                      value={item.endDate || ''}
                      placeholder="End (e.g. Present)"
                      onChange={(e) => updateItem(sIdx, iIdx, { endDate: e.target.value })}
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={item.description || ''}
                    placeholder="Details..."
                    onChange={(e) => updateItem(sIdx, iIdx, { description: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-1.5 text-xs text-[#E6E8EE] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
