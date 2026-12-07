import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ACCORDIONS,
  formatPrice,
  FRAME_OPTIONS,
  PAPER_OPTIONS,
  PRINTS,
  SIGNATURE_OPTIONS,
  SIZE_OPTIONS,
  type CurrencyCode,
} from '../gallery/data';
import { clampQty } from '../gallery/cart';
import { CroppedPrintImage } from './CroppedPrintImage';

export interface PrintOpenRequest {
  printId: number;
  openSeq: number;
  fromRect: DOMRect | null;
}

interface PrintPageProps {
  open: boolean;
  request: PrintOpenRequest;
  currency: CurrencyCode;
  reducedMotion: boolean;
  savedIds: number[];
  onToggleSave: (printId: number) => void;
  onAddToBag: (config: {
    printId: number;
    paper: string;
    size: string;
    signature: string;
    frame: string;
    qty: number;
  }) => void;
  onSelectCollectionPrint: (printId: number, fromRect: DOMRect | null) => void;
  onOpenRoomPreview: (printId: number) => void;
}

export function PrintPage({
  open,
  request,
  currency,
  reducedMotion,
  savedIds,
  onToggleSave,
  onAddToBag,
  onSelectCollectionPrint,
  onOpenRoomPreview,
}: PrintPageProps) {
  const { printId, openSeq, fromRect } = request;
  const print = PRINTS[printId] ?? PRINTS[0];

  const [paper, setPaper] = useState<string>(PAPER_OPTIONS[0]);
  const [size, setSize] = useState<string>(SIZE_OPTIONS[1]);
  const [signature, setSignature] = useState<string>(SIGNATURE_OPTIONS[0]);
  const [frame, setFrame] = useState<string>(FRAME_OPTIONS[0].label);
  const [qty, setQty] = useState<number>(1);
  const [openAccs, setOpenAccs] = useState<Record<string, boolean>>({});

  const [detailsShown, setDetailsShown] = useState(false);
  const [hideImgForFlyer, setHideImgForFlyer] = useState(false);
  const [flyerRect, setFlyerRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const pageRef = useRef<HTMLElement | null>(null);
  const pageImgRef = useRef<HTMLDivElement | null>(null);
  const flyerRef = useRef<HTMLDivElement | null>(null);
  const collectionRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Reset product options and run entrance timings whenever a print opens
  useEffect(() => {
    if (!open) {
      setDetailsShown(false);
      setHideImgForFlyer(false);
      setFlyerRect(null);
      return;
    }

    setQty(1);
    setDetailsShown(reducedMotion);

    const detailsTimer = window.setTimeout(
      () => {
        setDetailsShown(true);
      },
      reducedMotion ? 0 : 1000,
    );

    return () => {
      window.clearTimeout(detailsTimer);
    };
  }, [open, openSeq, reducedMotion]);

  // Trigger flyer animation from fromRect -> .page-img rect
  useLayoutEffect(() => {
    if (!open) return;

    if (pageRef.current) {
      pageRef.current.scrollTo({
        top: 0,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }

    if (!fromRect || reducedMotion || fromRect.width <= 0 || fromRect.height <= 0) {
      setHideImgForFlyer(false);
      setFlyerRect(null);
      return;
    }

    setHideImgForFlyer(true);

    let rafId = 0;
    let fallbackTimer = 0;
    let cancelled = false;

    rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      const targetEl = pageImgRef.current;
      if (!targetEl) {
        setHideImgForFlyer(false);
        return;
      }
      const toRect = targetEl.getBoundingClientRect();
      if (toRect.width <= 0 || toRect.height <= 0) {
        setHideImgForFlyer(false);
        return;
      }

      setFlyerRect({
        left: toRect.left,
        top: toRect.top,
        width: toRect.width,
        height: toRect.height,
      });

      window.requestAnimationFrame(() => {
        if (cancelled) return;
        const flyerEl = flyerRef.current;
        if (!flyerEl) {
          setHideImgForFlyer(false);
          setFlyerRect(null);
          return;
        }
        const dx = fromRect.left - toRect.left;
        const dy = fromRect.top - toRect.top;
        const sx = fromRect.width / toRect.width;
        const sy = fromRect.height / toRect.height;

        const anim = flyerEl.animate(
          [
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
            { transform: 'translate(0px, 0px) scale(1, 1)' },
          ],
          {
            duration: 300,
            easing: 'cubic-bezier(0.25, 0.75, 0.25, 1)',
            fill: 'forwards',
          },
        );

        const finish = () => {
          if (cancelled) return;
          setHideImgForFlyer(false);
          setFlyerRect(null);
        };

        anim.finished.then(finish).catch(finish);
        fallbackTimer = window.setTimeout(finish, 360);
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
    };
  }, [open, openSeq, fromRect, reducedMotion]);

  const isSaved = savedIds.includes(print.id);
  const collectionIds = [
    print.id,
    (print.id + 1) % PRINTS.length,
    (print.id + 2) % PRINTS.length,
    (print.id + 3) % PRINTS.length,
  ];

  const toggleAccordion = (id: string) => {
    setOpenAccs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {flyerRect && (
        <div
          ref={flyerRef}
          className="flyer"
          style={{
            left: `${flyerRect.left}px`,
            top: `${flyerRect.top}px`,
            width: `${flyerRect.width}px`,
            height: `${flyerRect.height}px`,
          }}
        >
          <CroppedPrintImage printId={print.id} className="w-full h-full" />
        </div>
      )}

      <section
        ref={pageRef}
        id="page"
        aria-label={`${print.title} product page`}
        aria-hidden={!open}
        className={open ? 'is-open' : ''}
      >
        <div className="page-wrap">
          <div className="page-left">
            <CroppedPrintImage
              innerRef={pageImgRef}
              printId={print.id}
              ariaLabel={`${print.title} by ${print.artist}`}
              className={`page-img ${hideImgForFlyer ? 'is-hidden-for-flyer' : ''}`}
            />

            <div className={`page-meta page-details-fade ${detailsShown ? 'is-shown' : ''}`}>
              <span>1/1</span>

              <button
                type="button"
                className="page-meta-room"
                onClick={() => onOpenRoomPreview(print.id)}
              >
                <svg
                  className="page-meta-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4l8-4.6z" />
                  <path d="M12 21.2V12" />
                  <path d="M20 7.4L12 12 4 7.4" />
                </svg>
                <span>View in room</span>
              </button>

              <button
                type="button"
                className="page-meta-save"
                aria-label={isSaved ? 'Remove bookmark' : 'Save print'}
                aria-pressed={isSaved}
                onClick={() => onToggleSave(print.id)}
              >
                <svg
                  className="page-meta-icon"
                  viewBox="0 0 24 24"
                  fill={isSaved ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3.5h12v17l-6-4-6 4v-17z" />
                </svg>
              </button>
            </div>
          </div>

          <div className={`page-right page-details-fade ${detailsShown ? 'is-shown' : ''}`}>
            <h1 className="page-title">{print.title}</h1>
            <div className="page-artist">{print.artist}</div>
            <p className="page-desc">{print.description}</p>
            <div className="page-price">{formatPrice(print.price, currency)}</div>
            <div className="page-tax">Prices include VAT. Shipping calculated at checkout.</div>

            <div className="opt-groups">
              <div>
                <div className="opt-label">
                  Paper <span className="opt-label-val">{paper}</span>
                </div>
                <div className="opt-chips" role="radiogroup" aria-label="Paper">
                  {PAPER_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={paper === opt}
                      className={`chip ${paper === opt ? 'is-selected' : ''}`}
                      onClick={() => setPaper(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="opt-label">
                  Size <span className="opt-label-val">{size}</span>
                </div>
                <div className="opt-chips" role="radiogroup" aria-label="Size">
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={size === opt}
                      className={`chip ${size === opt ? 'is-selected' : ''}`}
                      onClick={() => setSize(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="opt-label">
                  Signature <span className="opt-label-val">{signature}</span>
                </div>
                <div className="opt-chips" role="radiogroup" aria-label="Signature">
                  {SIGNATURE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="radio"
                      aria-checked={signature === opt}
                      className={`chip ${signature === opt ? 'is-selected' : ''}`}
                      onClick={() => setSignature(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="opt-label">
                  Frame <span className="opt-label-val">{frame}</span>
                </div>
                <div className="frame-chips" role="radiogroup" aria-label="Frame">
                  {FRAME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={frame === opt.label}
                      className={`frame-chip ${frame === opt.label ? 'is-selected' : ''}`}
                      onClick={() => setFrame(opt.label)}
                    >
                      <div
                        className={`frame-thumb ${
                          opt.id === 'classic'
                            ? 'is-classic'
                            : opt.id === 'canvas'
                              ? 'is-canvas'
                              : ''
                        }`}
                      >
                        <CroppedPrintImage printId={print.id} className="w-full h-full" />
                      </div>
                      <span className="frame-chip-label">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="buy-row">
              <div className="qty-stepper" aria-label="Quantity">
                <button
                  type="button"
                  className="qty-btn"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => clampQty(q - 1))}
                >
                  −
                </button>
                <span data-testid="page-qty">{qty}</span>
                <button
                  type="button"
                  className="qty-btn"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => clampQty(q + 1))}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="add-bag-btn"
                onClick={() =>
                  onAddToBag({
                    printId: print.id,
                    paper,
                    size,
                    signature,
                    frame,
                    qty,
                  })
                }
              >
                ADD TO BAG
              </button>
            </div>

            <div className="accordions">
              {ACCORDIONS.map((acc) => {
                const isOpen = !!openAccs[acc.id];
                return (
                  <div key={acc.id} className={`acc-row ${isOpen ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="acc-trigger"
                      aria-expanded={isOpen}
                      onClick={() => toggleAccordion(acc.id)}
                    >
                      <span>{acc.title}</span>
                      <span className="acc-plus" aria-hidden="true">
                        +
                      </span>
                    </button>
                    <div className="acc-body-wrap">
                      <div className="acc-body-inner">
                        <div className="acc-body">{acc.body}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={`collection-band page-details-fade ${detailsShown ? 'is-shown' : ''}`}>
          <h2 className="collection-heading">GET THE COLLECTION</h2>
          <div className="collection-row">
            {collectionIds.map((cid) => {
              const card = PRINTS[cid];
              return (
                <button
                  key={card.id}
                  type="button"
                  className="print-card"
                  onClick={() => {
                    const el = collectionRefs.current[card.id];
                    onSelectCollectionPrint(
                      card.id,
                      el ? el.getBoundingClientRect() : null,
                    );
                  }}
                >
                  <div
                    className="print-card-img-wrap"
                    ref={(el) => {
                      collectionRefs.current[card.id] = el;
                    }}
                  >
                    <CroppedPrintImage
                      printId={card.id}
                      ariaLabel={`${card.title} by ${card.artist}`}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="print-card-title">{card.title}</div>
                  <div className="print-card-artist">{card.artist}</div>
                  <div className="print-card-price">{formatPrice(card.price, currency)}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
