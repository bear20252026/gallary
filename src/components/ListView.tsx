import { useRef } from 'react';
import { formatPrice, PRINTS, type CurrencyCode } from '../gallery/data';
import { CroppedPrintImage } from './CroppedPrintImage';

interface ListViewProps {
  open: boolean;
  currency: CurrencyCode;
  onSelectPrint: (printId: number, fromRect: DOMRect | null) => void;
}

export function ListView({ open, currency, onSelectPrint }: ListViewProps) {
  const cardImgRefs = useRef<Record<number, HTMLDivElement | null>>({});

  return (
    <section
      id="list"
      aria-label="All prints"
      aria-hidden={!open}
      className={open ? 'is-open' : ''}
    >
      <h2 className="list-heading">CITRUS SEASON — ALL PRINTS</h2>
      <div className="list-grid">
        {PRINTS.map((print) => (
          <button
            key={print.id}
            type="button"
            className="print-card"
            onClick={() => {
              const el = cardImgRefs.current[print.id];
              onSelectPrint(print.id, el ? el.getBoundingClientRect() : null);
            }}
          >
            <div
              className="print-card-img-wrap"
              ref={(el) => {
                cardImgRefs.current[print.id] = el;
              }}
            >
              <CroppedPrintImage
                printId={print.id}
                ariaLabel={`${print.title} by ${print.artist}`}
                className="w-full h-full"
              />
            </div>
            <div className="print-card-title">{print.title}</div>
            <div className="print-card-artist">{print.artist}</div>
            <div className="print-card-price">{formatPrice(print.price, currency)}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
