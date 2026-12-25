import {useEffect} from 'react';
import {X} from 'lucide-react';
import {FULL_LETTER} from '../data/storyContent';

interface LetterOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function LetterOverlay({open, onClose}: LetterOverlayProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#060b1d]/75 backdrop-blur-md animate-veil-enter"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="keepsake-letter-title"
    >
      <article
        className="relative w-full max-w-[620px] max-h-[86vh] flex flex-col bg-[#121933]/95 border border-[#f4c97e]/25 rounded-2xl shadow-2xl animate-letter-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 sm:px-9 pt-6 pb-4 border-b border-[#f8f3e9]/10">
          <p className="text-xs tracking-wide text-[#f2cb8a]/90 whitespace-nowrap">
            Một lá thư nhỏ từ Sky · {FULL_LETTER.dateLabel}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#f8f3e9]/75 hover:text-[#fff8ec] hover:bg-[#f8f3e9]/10 transition-colors cursor-pointer shrink-0"
            aria-label="Đóng bức thư"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="letter-scroll overflow-y-auto px-6 sm:px-9 py-7 space-y-5 text-[#f3ece0]/92">
          <h2
            id="keepsake-letter-title"
            className="font-display text-3xl sm:text-4xl font-semibold text-[#fff6e3] tracking-tight text-balance"
          >
            {FULL_LETTER.salutation}
          </h2>

          <div className="space-y-4 text-[15px] sm:text-base leading-[1.75] text-[#ebe3d4]/90">
            {FULL_LETTER.paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <p className="font-display italic text-2xl sm:text-[26px] text-[#fbd89c] pt-2 text-balance">
            {FULL_LETTER.closingWish}
          </p>

          <div className="pt-4 border-t border-[#f8f3e9]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm text-[#e8decb]/80">
            <span className="font-medium text-[#fff4de]">{FULL_LETTER.signOff}</span>
            <span className="text-xs text-[#e8decb]/65">{FULL_LETTER.dateLabel}</span>
          </div>
        </div>

        <div className="px-6 sm:px-9 py-4 border-t border-[#f8f3e9]/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full text-sm font-medium bg-[#f4c97e] text-[#11172f] hover:bg-[#fae0aa] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </article>
    </div>
  );
}
