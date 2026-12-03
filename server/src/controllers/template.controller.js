import asyncHandler from '../utils/asyncHandler.js';
import Template from '../models/Template.js';

const FALLBACK_TEMPLATES = [
  {
    id: 'minimal',
    name: 'Minimal Editorial',
    description: 'Clean white editorial layout with serif headings and focused single-column reading flow.',
    previewImage: '',
    defaultTheme: { accent: '#4F46E5', mode: 'light', fontPair: 'serif-sans' },
  },
  {
    id: 'bento',
    name: 'Bento Grid',
    description: 'Modern modular grid of rounded cards showcasing languages, contribution heatmap, and featured projects.',
    previewImage: '',
    defaultTheme: { accent: '#4F46E5', mode: 'dark', fontPair: 'inter-jetbrains' },
  },
  {
    id: 'terminal',
    name: 'Terminal CLI',
    description: 'Monospace hacker aesthetic with typed hero banner, file-style project listings, and blinking cursor.',
    previewImage: '',
    defaultTheme: { accent: '#A3E635', mode: 'dark', fontPair: 'mono' },
  },
];

export const listTemplates = asyncHandler(async (_req, res) => {
  const templates = await Template.find().sort({ id: 1 }).lean();
  return res.json({
    success: true,
    data: templates.length > 0
      ? templates.filter((template) => template.isActive)
      : FALLBACK_TEMPLATES,
  });
});
