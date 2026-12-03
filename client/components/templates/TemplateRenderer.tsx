import type { PortfolioData } from '@shared/types';
import { MinimalTemplate } from './minimal/MinimalTemplate';
import { BentoTemplate } from './bento/BentoTemplate';
import { TerminalTemplate } from './terminal/TerminalTemplate';

export interface TemplateRendererProps {
  templateId: 'minimal' | 'bento' | 'terminal';
  data: PortfolioData;
  theme: PortfolioData['theme'];
}

/**
 * Canonical default export shared by Person C's public/preview pages
 * and Person D's live split-pane Editor DeviceFrame.
 * Pure dispatch component — templates never fetch data internally.
 */
export default function TemplateRenderer({
  templateId,
  data,
  theme,
}: TemplateRendererProps) {
  switch (templateId) {
    case 'minimal':
      return <MinimalTemplate data={data} theme={theme} />;
    case 'terminal':
      return <TerminalTemplate data={data} theme={theme} />;
    case 'bento':
    default:
      return <BentoTemplate data={data} theme={theme} />;
  }
}
