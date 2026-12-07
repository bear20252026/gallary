import { useEffect, useRef, useState } from 'react';
import { formatPrice, PRINTS, type CurrencyCode } from '../gallery/data';
import { CroppedPrintImage } from './CroppedPrintImage';

export type UtilityModalType =
  | null
  | { type: 'search' }
  | { type: 'info' }
  | { type: 'auctions' }
  | { type: 'help' }
  | { type: 'account' }
  | { type: 'saved' }
  | { type: 'room'; printId: number };

interface UtilityModalProps {
  modal: UtilityModalType;
  currency: CurrencyCode;
  savedIds: number[];
  onClose: () => void;
  onSelectPrint: (printId: number) => void;
}

export function UtilityModal({
  modal,
  currency,
  savedIds,
  onClose,
  onSelectPrint,
}: UtilityModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (modal?.type === 'search') {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const filtered = PRINTS.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.artist.toLowerCase().includes(q) ||
      String(p.year).includes(q)
    );
  });

  const savedPrints = PRINTS.filter((p) => savedIds.includes(p.id));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 style={{ fontFamily: 'var(--font-cond)', fontWeight: 600, fontSize: 26, textTransform: 'uppercase', margin: 0 }}>
            {modal.type === 'search' && 'Search Citrus Season'}
            {modal.type === 'info' && 'Zestwell — Exhibition Info'}
            {modal.type === 'auctions' && 'Signed Editions & Auctions'}
            {modal.type === 'help' && 'Collector Help & Care'}
            {modal.type === 'account' && 'Collector Account'}
            {modal.type === 'saved' && 'Saved Prints'}
            {modal.type === 'room' && `View in Room — ${PRINTS[modal.printId]?.title}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{ minWidth: 28, minHeight: 28, fontFamily: 'var(--font-mono)', fontSize: 20 }}
          >
            ×
          </button>
        </div>

        {modal.type === 'search' && (
          <div>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, artist, or year…"
              aria-label="Search prints"
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid var(--ink-35)',
                background: 'var(--wall)',
                color: 'var(--ink)',
                fontFamily: 'var(--font-serif)',
                fontSize: 15,
                marginBottom: 16,
                boxSizing: 'border-box',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.length === 0 ? (
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-60)' }}>
                  No prints matched "{query}".
                </p>
              ) : (
                filtered.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectPrint(p.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: 8,
                      borderBottom: '1px solid var(--ink-15)',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ width: 42, aspectRatio: '3 / 4', flexShrink: 0 }}>
                      <CroppedPrintImage printId={p.id} className="w-full h-full" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 15 }}>{p.title}</div>
                      <div style={{ fontStyle: 'italic', fontSize: 13, color: 'var(--ink-60)' }}>
                        {p.artist} · {p.year}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                      {formatPrice(p.price, currency)}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {modal.type === 'info' && (
          <div style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--ink-60)' }}>
            <p style={{ marginTop: 0, color: 'var(--ink)' }}>
              <strong>Citrus Season</strong> brings together nine flat-gouache studies of tabletop fruit, striped ceramics, and sunlit window sills.
            </p>
            <p>
              Every edition is printed to order on archival matte cotton rag or recycled paper using pigment inks calibrated for warm cream highlights.
            </p>
            <p style={{ marginBottom: 0, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              EXHIBITION PASSAGE · 9 EDITIONS · ARCHIVAL PIGMENT ON MATTE STOCK
            </p>
          </div>
        )}

        {modal.type === 'auctions' && (
          <div style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--ink-60)' }}>
            <p style={{ marginTop: 0, color: 'var(--ink)' }}>
              Signed &amp; Numbered collector editions from the Citrus Season series are released seasonally.
            </p>
            <p style={{ marginBottom: 0 }}>
              Open any print page and select <strong>Signed and Numbered</strong> under Signature to reserve an edition directly.
            </p>
          </div>
        )}

        {modal.type === 'help' && (
          <div style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--ink-60)' }}>
            <p style={{ marginTop: 0 }}>
              <strong>Navigating the Gallery:</strong> Scroll or drag along the curved passage to walk past the walls. Click any framed print to step closer, then click again to open its edition page. Press Esc or click away to return to the walk.
            </p>
            <p style={{ marginBottom: 0 }}>
              <strong>Shipping &amp; Returns:</strong> Unframed prints ship rolled in 3–5 working days and can be returned within 30 days.
            </p>
          </div>
        )}

        {modal.type === 'account' && (
          <div style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--ink-60)' }}>
            <p style={{ marginTop: 0, color: 'var(--ink)' }}>
              Guest Collector Session
            </p>
            <p style={{ marginBottom: 0 }}>
              Saved prints: {savedPrints.length} · Currency: {currency}
            </p>
          </div>
        )}

        {modal.type === 'saved' && (
          <div>
            {savedPrints.length === 0 ? (
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-60)' }}>
                NO SAVED PRINTS YET — BOOKMARK ANY PRINT ON ITS PRODUCT PAGE.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {savedPrints.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectPrint(p.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      padding: 8,
                      borderBottom: '1px solid var(--ink-15)',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ width: 42, aspectRatio: '3 / 4', flexShrink: 0 }}>
                      <CroppedPrintImage printId={p.id} className="w-full h-full" />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500, fontSize: 15 }}>{p.title}</div>
                      <div style={{ fontStyle: 'italic', fontSize: 13, color: 'var(--ink-60)' }}>
                        {p.artist}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                      {formatPrice(p.price, currency)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {modal.type === 'room' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(180deg, #FBF3E3 0%, #F5EBD8 72%, #EFDAB8 72%, #F3E1C3 100%)',
                padding: '36px 24px 48px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                border: '1px solid var(--ink-15)',
              }}
            >
              <div
                style={{
                  width: 170,
                  aspectRatio: '3 / 4.08',
                  boxShadow: '0 0 0 8px #F6EAD8, 0 0 0 13px #D3AA72, 0 12px 24px rgba(58,53,80,0.16)',
                }}
              >
                <CroppedPrintImage printId={modal.printId} className="w-full h-full" />
              </div>
              <div
                style={{
                  marginTop: 22,
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  letterSpacing: '0.1em',
                  color: 'var(--ink-60)',
                  textTransform: 'uppercase',
                }}
              >
                SCALE PREVIEW · 16.5 × 23.4" (A2) ON WARM PLASTER WALL
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
