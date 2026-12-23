import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Share2, X } from 'lucide-react';
import { encodePatternMask } from '../engine/bingoEngine';
import type { GameMode, WinPatternId } from '../types/bingo';

interface InviteModalProps {
  roomCode: string;
  mode: GameMode;
  themeId: string;
  maxNumber?: number;
  pattern: WinPatternId;
  customPatternCells?: number[];
  freeSpace: boolean;
  onClose: () => void;
}

export const InviteModal: React.FC<InviteModalProps> = ({
  roomCode,
  mode,
  themeId,
  maxNumber = 75,
  pattern,
  customPatternCells,
  freeSpace,
  onClose,
}) => {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const shareUrl = (() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('join', roomCode);
    url.searchParams.set('mode', mode);
    url.searchParams.set('pattern', pattern);
    if (pattern === 'custom' && customPatternCells && customPatternCells.length > 0) {
      url.searchParams.set('cm', encodePatternMask(customPatternCells));
    }
    if (mode === 'classic75' && maxNumber !== 75) url.searchParams.set('max', String(maxNumber));
    if (mode === 'familyTheme') url.searchParams.set('theme', themeId);
    if (!freeSpace) url.searchParams.set('free', '0');
    return url.toString();
  })();

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#08242B', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Family Bingo Night!',
          text: `Join my Bingo room ${roomCode}!`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    handleCopy();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Invite Friends & Family">
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h3>Invite Players</h3>
            <p className="modal-subtitle">Scan with any phone camera or share the code</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="invite-room-banner">
          <span className="invite-room-banner__label">ROOM CODE</span>
          <strong className="invite-room-banner__code">{roomCode}</strong>
        </div>

        <div className="qr-frame">
          {qrUrl ? (
            <img src={qrUrl} alt={`QR code to join room ${roomCode}`} width={210} height={210} />
          ) : (
            <div className="qr-placeholder">Generating QR...</div>
          )}
        </div>

        <p className="invite-tip">
          On the same Wi-Fi, players get live balls automatically. Offline or on different networks,
          just call numbers out loud and verify wins with their 4-letter Card Code!
        </p>

        <div className="modal-actions-row">
          <button type="button" className="btn btn--secondary" onClick={handleCopy}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            <span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
          </button>
          <button type="button" className="btn btn--primary" onClick={handleNativeShare}>
            <Share2 size={18} />
            <span>Share Invite</span>
          </button>
        </div>
      </div>
    </div>
  );
};
