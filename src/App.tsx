import { useCallback, useEffect, useRef, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { GalleryGui } from './components/GalleryGui';
import { HeaderNav } from './components/HeaderNav';
import { ListView } from './components/ListView';
import { PrintPage, type PrintOpenRequest } from './components/PrintPage';
import { UtilityModal, type UtilityModalType } from './components/UtilityModal';
import {
  addToBag,
  getBagCount,
  removeLine,
  updateLineQty,
  type BagLine,
} from './gallery/cart';
import { PRINTS, type CurrencyCode } from './gallery/data';
import { GalleryCanvas, type GalleryHandle } from './gallery/GalleryCanvas';

type ViewMode = 'gallery' | 'list' | 'page';

export default function App() {
  const galleryRef = useRef<GalleryHandle | null>(null);

  const [view, setView] = useState<ViewMode>('gallery');
  const [entered, setEntered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [lastPrintId, setLastPrintId] = useState<number>(0);

  const [hoverPrint, setHoverPrint] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pill, setPill] = useState({ visible: false, x: 0, y: 0 });

  const [printRequest, setPrintRequest] = useState<PrintOpenRequest>({
    printId: 0,
    openSeq: 0,
    fromRect: null,
  });

  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<BagLine[]>([]);
  const [enteringKey, setEnteringKey] = useState<string | null>(null);

  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [utilityModal, setUtilityModal] = useState<UtilityModalType>(null);

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Global keyboard shortcuts: Cmd/Ctrl+K for search, Escape for bag drawer / page
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setUtilityModal({ type: 'search' });
        return;
      }
      if (e.key === 'Escape') {
        if (bagOpen) {
          setBagOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bagOpen]);

  const handleIntroStart = useCallback(() => {
    setEntered(true);
  }, []);

  const handleFocusChange = useCallback((isFocused: boolean, printId: number | null) => {
    setFocused(isFocused);
    if (printId !== null) {
      setLastPrintId(printId);
    }
  }, []);

  const openPrint = useCallback((printId: number, fromRect: DOMRect | null) => {
    setLastPrintId(printId);
    setPill({ visible: false, x: 0, y: 0 });
    setPrintRequest((prev) => ({
      printId,
      openSeq: prev.openSeq + 1,
      fromRect,
    }));
    setView('page');
  }, []);

  const goToGallery = useCallback(() => {
    if (view === 'gallery') {
      if (focused) {
        galleryRef.current?.stepBack();
      }
      return;
    }
    const targetPrintId = lastPrintId;
    setView('gallery');
    galleryRef.current?.focusNearestOuterPrint(targetPrintId);
  }, [view, focused, lastPrintId]);

  const goToList = useCallback(() => {
    setPill({ visible: false, x: 0, y: 0 });
    setView('list');
  }, []);

  const handleCycleCurrency = useCallback(() => {
    setCurrency((prev) => (prev === 'USD' ? 'EUR' : prev === 'EUR' ? 'GBP' : 'USD'));
  }, []);

  const handleToggleSave = useCallback((printId: number) => {
    setSavedIds((prev) =>
      prev.includes(printId)
        ? prev.filter((id) => id !== printId)
        : [...prev, printId],
    );
  }, []);

  const handleAddToBag = useCallback(
    (config: {
      printId: number;
      paper: string;
      size: string;
      signature: string;
      frame: string;
      qty: number;
    }) => {
      const print = PRINTS[config.printId];
      if (!print) return;
      const { nextItems, addedKey, isNewLine } = addToBag(bagItems, print, config);
      setBagItems(nextItems);
      setEnteringKey(isNewLine && !reducedMotion ? addedKey : null);
      setBagOpen(true);
    },
    [bagItems, reducedMotion],
  );

  const bagCount = getBagCount(bagItems);
  const galleryActive = view === 'gallery' && !bagOpen && !utilityModal;

  return (
    <div data-view={view} data-focused={focused ? 'true' : 'false'}>
      <HeaderNav
        solid={view !== 'gallery'}
        entered={entered}
        activeView={view}
        currency={currency}
        bagCount={bagCount}
        savedCount={savedIds.length}
        onGoGallery={goToGallery}
        onGoList={goToList}
        onOpenSearch={() => setUtilityModal({ type: 'search' })}
        onCycleCurrency={handleCycleCurrency}
        onOpenUtility={(tab) => setUtilityModal({ type: tab })}
        onOpenBag={() => setBagOpen(true)}
      />

      <main
        id="gallery"
        className={`${dragging ? 'is-dragging' : ''} ${hoverPrint ? 'is-hover-print' : ''}`}
      >
        <GalleryCanvas
          ref={galleryRef}
          active={galleryActive}
          reducedMotion={reducedMotion}
          onIntroStart={handleIntroStart}
          onFocusChange={handleFocusChange}
          onOpenPrint={openPrint}
          onPillChange={setPill}
          onHoverPrintChange={setHoverPrint}
          onDragChange={setDragging}
        />
        <div id="veil" className={entered ? 'is-cleared' : ''} aria-hidden="true" />
      </main>

      <GalleryGui
        hidden={view !== 'gallery'}
        toggleHidden={view === 'page'}
        entered={entered}
        focused={focused}
        activeToggle={view === 'list' ? 'list' : 'gallery'}
        onPrev={() => galleryRef.current?.stepSlot(-1)}
        onNext={() => galleryRef.current?.stepSlot(1)}
        onSelectGallery={goToGallery}
        onSelectList={goToList}
      />

      <div
        className={`pill ${pill.visible && view === 'gallery' ? 'is-visible' : ''}`}
        style={{ left: `${pill.x}px`, top: `${pill.y}px` }}
        aria-hidden="true"
      >
        OPEN THE PRINT
      </div>

      <PrintPage
        open={view === 'page'}
        request={printRequest}
        currency={currency}
        reducedMotion={reducedMotion}
        savedIds={savedIds}
        onToggleSave={handleToggleSave}
        onAddToBag={handleAddToBag}
        onSelectCollectionPrint={(id, rect) => openPrint(id, rect)}
        onOpenRoomPreview={(id) => setUtilityModal({ type: 'room', printId: id })}
      />

      <ListView
        open={view === 'list'}
        currency={currency}
        onSelectPrint={(id, rect) => openPrint(id, rect)}
      />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        enteringKey={enteringKey}
        currency={currency}
        onClose={() => setBagOpen(false)}
        onUpdateQty={(key, delta) =>
          setBagItems((prev) => updateLineQty(prev, key, delta))
        }
        onRemove={(key) => setBagItems((prev) => removeLine(prev, key))}
        onCheckoutDone={() => setBagItems([])}
      />

      <UtilityModal
        modal={utilityModal}
        currency={currency}
        savedIds={savedIds}
        onClose={() => setUtilityModal(null)}
        onSelectPrint={(id) => openPrint(id, null)}
      />
    </div>
  );
}
