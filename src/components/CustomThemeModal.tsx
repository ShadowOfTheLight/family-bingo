import React, { useMemo, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import type { ThemePack } from '../types/bingo';

interface CustomThemeModalProps {
  onSave: (pack: ThemePack) => void;
  onClose: () => void;
}

const SAMPLE_ITEMS = [
  'Grandma laughs',
  'Someone says "Bingo!" early',
  'Snack bowl empty',
  'Kids giggle',
  'Phone rings',
  'Group cheer',
  'Photo time',
  'Coffee refill',
  'Funny story',
  'Pet visits',
  'Song gets stuck',
  'High five',
  'Lucky guess',
  'Close call',
  'Tea time',
  'Warm hug',
  'Friendly debate',
  'Big yawn',
  'Dessert seconds',
  'Surprise joke',
  'Doorbell rings',
  'Victory dance',
  'Cozy blanket',
  'Happy memory',
  'Best smile',
];

export const CustomThemeModal: React.FC<CustomThemeModalProps> = ({ onSave, onClose }) => {
  const [name, setName] = useState('');
  const [rawText, setRawText] = useState('');

  const parsedItems = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const line of rawText.split(/\r?\n|,/)) {
      const cleaned = line.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cleaned);
    }
    return out;
  }, [rawText]);

  const canSave = name.trim().length > 0 && parsedItems.length >= 24;

  const handleSave = () => {
    if (!canSave) return;
    const pack: ThemePack = {
      id: `custom-${Date.now().toString(36)}`,
      name: name.trim(),
      emoji: '✨',
      tagline: `${parsedItems.length} custom prompts`,
      items: parsedItems,
      isCustom: true,
    };
    onSave(pack);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Custom Theme Pack">
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={20} className="text-emerald" />
            <div>
              <h3>New Custom Theme</h3>
              <p className="modal-subtitle">Enter at least 24 prompts (one per line or comma-separated)</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="custom-theme-name">
            Theme Name
          </label>
          <input
            id="custom-theme-name"
            type="text"
            className="text-input"
            placeholder="e.g. Grandma's Birthday, Camping Night..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={32}
          />
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <label className="field-label" htmlFor="custom-theme-items">
              Prompts ({parsedItems.length} / 24 min)
            </label>
            <button
              type="button"
              className="preset-chip"
              onClick={() => setRawText(SAMPLE_ITEMS.join('\n'))}
            >
              Load Sample 25
            </button>
          </div>
          <textarea
            id="custom-theme-items"
            className="text-area"
            rows={7}
            placeholder={'Snack refill\nBad dad joke\nPet photobomb\n...'}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
          />
        </div>

        <div className="modal-actions-row">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" disabled={!canSave} onClick={handleSave}>
            <Check size={18} />
            <span>Save Theme</span>
          </button>
        </div>
      </div>
    </div>
  );
};
