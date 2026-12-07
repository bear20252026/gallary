interface GalleryGuiProps {
  hidden: boolean;
  toggleHidden: boolean;
  entered: boolean;
  focused: boolean;
  activeToggle: 'gallery' | 'list';
  onPrev: () => void;
  onNext: () => void;
  onSelectGallery: () => void;
  onSelectList: () => void;
}

export function GalleryGui({
  hidden,
  toggleHidden,
  entered,
  focused,
  activeToggle,
  onPrev,
  onNext,
  onSelectGallery,
  onSelectList,
}: GalleryGuiProps) {
  const maskDelay = (idx: number) =>
    ({ '--intro-delay': `${250 + idx * 60}ms` }) as React.CSSProperties;

  return (
    <>
      <div
        className={`gui ${hidden ? 'is-hidden' : ''} ${entered ? 'is-entered' : ''}`}
        aria-hidden={hidden}
      >
        <div className="arrows">
          <button
            type="button"
            className="arrow-btn"
            aria-label="Previous print"
            onClick={onPrev}
          >
            <svg
              className="arrow-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="M11 6l-6 6 6 6" />
            </svg>
          </button>
          <button
            type="button"
            className="arrow-btn"
            aria-label="Next print"
            onClick={onNext}
          >
            <svg
              className="arrow-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14" />
              <path d="M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>

        <div className="hint">
          <span className="mask-wrap">
            <span className="mask-line" style={maskDelay(0)}>
              {focused ? 'Click the painting to open it' : 'Scroll or drag to walk round'}
            </span>
          </span>
          <span className="mask-wrap">
            <span className="mask-line" style={maskDelay(1)}>
              {focused ? 'Esc or click away to step back' : 'Click a painting to look closer'}
            </span>
          </span>
        </div>

        <div className="caption">
          <p className="kicker">
            <span className="mask-wrap">
              <span className="mask-line" style={maskDelay(2)}>
                YOU ARE WALKING PAST
              </span>
            </span>
          </p>

          <div className="headline-row">
            <h1 className="headline">
              <span className="mask-wrap">
                <span className="mask-line" style={maskDelay(3)}>
                  <span className="headline-word">CITRUS</span>{' '}
                  <span className="headline-word">SEASON</span>
                </span>
              </span>
            </h1>

            <button type="button" className="enter-link" onClick={onSelectList}>
              <span className="mask-wrap">
                <span className="mask-line" style={maskDelay(4)}>
                  ENTER THE COLLECTION →
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>

      <div
        className={`toggle ${toggleHidden ? 'is-hidden' : ''}`}
        role="group"
        aria-label="View mode"
        aria-hidden={toggleHidden}
      >
        <button
          type="button"
          className={`toggle-btn ${activeToggle === 'gallery' ? 'is-active' : ''}`}
          aria-pressed={activeToggle === 'gallery'}
          onClick={onSelectGallery}
        >
          GALLERY
        </button>
        <button
          type="button"
          className={`toggle-btn ${activeToggle === 'list' ? 'is-active' : ''}`}
          aria-pressed={activeToggle === 'list'}
          onClick={onSelectList}
        >
          LIST
        </button>
      </div>
    </>
  );
}
