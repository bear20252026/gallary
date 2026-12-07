import { useEffect, useState } from 'react';
import type { BagLine } from '../gallery/cart';
import { getBagSubtotal } from '../gallery/cart';
import { formatPrice, type CurrencyCode } from '../gallery/data';
import { CroppedPrintImage } from './CroppedPrintImage';

interface BagDrawerProps {
  open: boolean;
  items: BagLine[];
  enteringKey: string | null;
  currency: CurrencyCode;
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onCheckoutDone: () => void;
}

export function BagDrawer({
  open,
  items,
  enteringKey,
  currency,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckoutDone,
}: BagDrawerProps) {
  const [checkedOut, setCheckedOut] = useState(false);

  useEffect(() => {
    if (!open) {
      setCheckedOut(false);
    }
  }, [open]);

  const subtotal = getBagSubtotal(items);

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`drawer ${open ? 'is-open' : ''}`}
        aria-label="Your bag"
        aria-hidden={!open}
        data-testid="bag-drawer"
      >
        <div className="drawer-header">
          <h2 className="drawer-title">YOUR BAG</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close bag"
          >
            ×
          </button>
        </div>

        <div className="drawer-items">
          {items.length === 0 ? (
            <div className="drawer-empty">
              {checkedOut ? 'THANK YOU — ORDER PLACED' : 'YOUR BAG IS EMPTY'}
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className={`drawer-item ${enteringKey === item.key ? 'is-entering' : ''}`}
              >
                <div className="drawer-item-thumb">
                  <CroppedPrintImage
                    printId={item.printId}
                    ariaLabel={item.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="drawer-item-info">
                  <div className="drawer-item-title">{item.title}</div>
                  <div className="drawer-item-artist">{item.artist}</div>
                  <div className="drawer-item-size">
                    {item.size} · {item.frame}
                  </div>
                  <div className="drawer-item-actions">
                    <div className="drawer-qty">
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Decrease quantity of ${item.title}`}
                        onClick={() => onUpdateQty(item.key, -1)}
                      >
                        −
                      </button>
                      <span>{item.qty}</span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Increase quantity of ${item.title}`}
                        onClick={() => onUpdateQty(item.key, 1)}
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="drawer-trash"
                      aria-label={`Remove ${item.title} from bag`}
                      onClick={() => onRemove(item.key)}
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="M19 6l-1 14H6L5 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="drawer-footer">
          <div className="drawer-subtotal">
            <span>Subtotal</span>
            <span data-testid="bag-subtotal">{formatPrice(subtotal, currency)}</span>
          </div>
          <button
            type="button"
            className="drawer-checkout"
            onClick={() => {
              if (items.length === 0) return;
              setCheckedOut(true);
              onCheckoutDone();
            }}
          >
            CHECKOUT →
          </button>
          {checkedOut && (
            <p className="drawer-checkout-note">
              Your Citrus Season prints are reserved. Archival tube dispatch in 3–5 working days.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
