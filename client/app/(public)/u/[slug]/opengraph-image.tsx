import { ImageResponse } from 'next/og';
import { getPublicPortfolio } from '@/lib/publicApi';
import { sanitizePlainText } from '@/components/templates/shared/SafeText';

export const runtime = 'nodejs';
export const alt = 'Developer Portfolio Social Card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/**
 * Auto-generated 1200x630 OpenGraph image via next/og using the creator's
 * name, headline, avatar, and accent color.
 */
export default async function OpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const portfolio = await getPublicPortfolio(params.slug);

  const name = portfolio
    ? sanitizePlainText(portfolio.profile.name)
    : 'GitFolio Developer Portfolio';
  const username = portfolio
    ? `@${sanitizePlainText(portfolio.profile.username)}`
    : 'github.com';
  const headline = portfolio
    ? sanitizePlainText(portfolio.headline.value).slice(0, 130)
    : 'Turn public GitHub repositories into a published portfolio and one-page resume.';
  const accent = portfolio?.theme.accent || '#4F46E5';
  const avatarUrl = portfolio?.profile.avatarUrl || '';
  const topLangs = portfolio
    ? portfolio.languages
        .slice(0, 4)
        .map((l) => l.name)
        .join('  ·  ')
    : 'Minimal  ·  Bento  ·  Terminal';

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          backgroundColor: '#0B0D12',
          backgroundImage: `radial-gradient(circle at 88% 12%, ${accent}44 0%, transparent 55%)`,
          color: '#E6E8EE',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '22px',
          }}
        >
          <span style={{ fontWeight: 700, letterSpacing: '-0.02em' }}>GitFolio</span>
          <span style={{ color: '#98A2B3', fontSize: '20px' }}>
            /u/{params.slug}
          </span>
        </div>

        {/* Identity & Headline */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '40px',
          }}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              width={148}
              height={148}
              style={{
                borderRadius: '28px',
                objectFit: 'cover',
                border: `3px solid ${accent}`,
              }}
            />
          ) : (
            <div
              style={{
                width: '148px',
                height: '148px',
                borderRadius: '28px',
                backgroundColor: '#151922',
                border: `3px solid ${accent}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '48px',
                fontWeight: 700,
                color: '#A3E635',
              }}
            >
              {initials || 'GF'}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              maxWidth: '840px',
            }}
          >
            <div
              style={{
                fontSize: '56px',
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                color: '#FFFFFF',
              }}
            >
              {name}
            </div>
            <div
              style={{
                fontSize: '28px',
                lineHeight: 1.35,
                color: '#CBD5E1',
              }}
            >
              {headline}
            </div>
          </div>
        </div>

        {/* Footer metadata */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid #262E3F',
            paddingTop: '24px',
            fontSize: '20px',
            color: '#98A2B3',
          }}
        >
          <span style={{ color: '#A3E635' }}>{username}</span>
          <span>{topLangs}</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
