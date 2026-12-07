import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SHEET_URL } from '../gallery/data';
import { computePrintCrop, computeDomCrop } from '../gallery/math';

interface CroppedPrintImageProps {
  printId: number;
  className?: string;
  role?: string;
  ariaLabel?: string;
  innerRef?: React.RefObject<HTMLDivElement | null>;
}

export function CroppedPrintImage({
  printId,
  className = '',
  role = 'img',
  ariaLabel,
  innerRef,
}: CroppedPrintImageProps) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const elRef = innerRef ?? localRef;
  const [bgStyle, setBgStyle] = useState<{
    backgroundSize: string;
    backgroundPosition: string;
  }>({
    backgroundSize: '300% 300%',
    backgroundPosition: '0px 0px',
  });

  const updateCrop = () => {
    const el = elRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const crop = computePrintCrop(printId);
    setBgStyle(computeDomCrop(crop, rect.width, rect.height));
  };

  useLayoutEffect(() => {
    updateCrop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printId]);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      updateCrop();
    });
    ro.observe(el);
    window.addEventListener('resize', updateCrop);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateCrop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printId]);

  return (
    <div
      ref={elRef}
      role={role}
      aria-label={ariaLabel}
      className={className}
      style={{
        backgroundImage: `url("${SHEET_URL}")`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: bgStyle.backgroundSize,
        backgroundPosition: bgStyle.backgroundPosition,
      }}
    />
  );
}
