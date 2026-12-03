import { ArrowUpRight } from 'lucide-react';
import type { PortfolioData, Section } from '@shared/types';
import { SafeText, sanitizeExternalUrl } from './SafeText';

export interface SectionsBlockProps {
  sections: Section[];
  theme: PortfolioData['theme'];
  variant: 'minimal' | 'bento' | 'terminal';
  headingFont?: string;
}

const SECTION_LABELS: Record<Section['type'], string> = {
  EXPERIENCE: 'Experience',
  EDUCATION: 'Education',
  ACHIEVEMENT: 'Achievements',
  SKILLS: 'Skills',
  LINKS: 'Links',
};

export function SectionsBlock({
  sections,
  theme,
  variant,
  headingFont,
}: SectionsBlockProps) {
  const nonEmpty = sections.filter((s) => s.items && s.items.length > 0);
  if (nonEmpty.length === 0) return null;

  const isDark = theme.mode === 'dark';
  const mutedText = isDark ? 'text-[#98A2B3]' : 'text-slate-600';

  if (variant === 'minimal') {
    const ruleBorder = isDark ? 'border-[#232938]' : 'border-[#E6E8EC]';
    return (
      <>
        {nonEmpty.map((section) => (
          <section
            key={section.type}
            aria-labelledby={`minimal-sec-${section.type}`}
            className={`pt-12 border-t ${ruleBorder} space-y-6`}
          >
            <h2
              id={`minimal-sec-${section.type}`}
              className="text-2xl font-semibold tracking-tight"
              style={{ fontFamily: headingFont }}
            >
              {SECTION_LABELS[section.type]}
            </h2>

            {section.type === 'LINKS' ? (
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {section.items.map((item, idx) => {
                  const safeUrl = sanitizeExternalUrl(item.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={idx}
                      href={safeUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4 hover:opacity-80"
                      style={{ color: theme.accent }}
                    >
                      <SafeText text={item.title} />
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-6">
                {section.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-1 sm:gap-6"
                  >
                    <div className={`text-xs font-mono tabular-nums pt-1 ${mutedText}`}>
                      {[item.startDate, item.endDate].filter(Boolean).join(' – ') || '—'}
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold">
                        <SafeText text={item.title} />
                        {item.subtitle ? (
                          <span className={`font-normal ${mutedText}`}>
                            {' · '}
                            <SafeText text={item.subtitle} />
                          </span>
                        ) : null}
                      </h3>
                      {item.description && (
                        <SafeText
                          as="p"
                          text={item.description}
                          className={`text-sm leading-relaxed ${mutedText}`}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </>
    );
  }

  if (variant === 'terminal') {
    const panelClass = isDark
      ? 'bg-[#0F131B] border-[#242C3D]'
      : 'bg-[#FFFFFF] border-[#CBD5E1]';
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {nonEmpty.map((section) => (
          <section
            key={section.type}
            className={`rounded-xl border p-5 sm:p-6 space-y-4 ${panelClass}`}
          >
            <h2 className="text-sm font-semibold" style={{ color: theme.accent }}>
              $ cat ./{section.type.toLowerCase()}.txt
            </h2>
            <div className="space-y-3.5">
              {section.items.map((item, idx) => {
                const safeUrl = sanitizeExternalUrl(item.url);
                return (
                  <div key={idx} className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="font-semibold underline underline-offset-4 hover:opacity-80 inline-flex items-center gap-1"
                          style={{ color: theme.accent }}
                        >
                          <SafeText text={item.title} />
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="font-semibold">
                          <SafeText text={item.title} />
                          {item.subtitle ? (
                            <span className={mutedText}>
                              {' — '}
                              <SafeText text={item.subtitle} />
                            </span>
                          ) : null}
                        </span>
                      )}
                      {(item.startDate || item.endDate) && (
                        <span className={`tabular-nums ${mutedText}`}>
                          [{[item.startDate, item.endDate].filter(Boolean).join('..')}]
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <SafeText
                        as="p"
                        text={item.description}
                        className={`leading-relaxed ${mutedText}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    );
  }

  // Bento variant tiles (returns grid children for parent 12-col Bento grid)
  const cardSurface = isDark
    ? 'bg-[#151922] border-[#262E3F]'
    : 'bg-[#FFFFFF] border-[#E2E8F0]';

  return (
    <>
      {nonEmpty.map((section) => {
        const span =
          section.type === 'EXPERIENCE'
            ? 'md:col-span-7'
            : section.type === 'EDUCATION' || section.type === 'SKILLS'
            ? 'md:col-span-5'
            : 'md:col-span-6';
        return (
          <section
            key={section.type}
            className={`${span} rounded-2xl border p-6 sm:p-7 space-y-4 ${cardSurface}`}
          >
            <h2
              className="text-lg font-semibold tracking-tight"
              style={{ fontFamily: headingFont }}
            >
              {SECTION_LABELS[section.type]}
            </h2>

            {section.type === 'LINKS' ? (
              <div className="flex flex-wrap gap-3">
                {section.items.map((item, idx) => {
                  const safeUrl = sanitizeExternalUrl(item.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={idx}
                      href={safeUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                        isDark
                          ? 'border-[#262E3F] hover:bg-[#1C2230]'
                          : 'border-[#E2E8F0] hover:bg-slate-50'
                      }`}
                    >
                      <SafeText text={item.title} />
                      <ArrowUpRight
                        className="h-3.5 w-3.5"
                        style={{ color: theme.accent }}
                        aria-hidden="true"
                      />
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                {section.items.map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold">
                        <SafeText text={item.title} />
                        {item.subtitle ? (
                          <span className={`font-normal ${mutedText}`}>
                            {' · '}
                            <SafeText text={item.subtitle} />
                          </span>
                        ) : null}
                      </h3>
                      {(item.startDate || item.endDate) && (
                        <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
                          {[item.startDate, item.endDate].filter(Boolean).join(' – ')}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <SafeText
                        as="p"
                        text={item.description}
                        className={`text-sm leading-relaxed ${mutedText}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
