import type { CurrencyCode } from '../gallery/data';

interface HeaderNavProps {
  solid: boolean;
  entered: boolean;
  activeView: 'gallery' | 'list' | 'page';
  currency: CurrencyCode;
  bagCount: number;
  savedCount: number;
  onGoGallery: () => void;
  onGoList: () => void;
  onOpenSearch: () => void;
  onCycleCurrency: () => void;
  onOpenUtility: (tab: 'info' | 'auctions' | 'help' | 'account' | 'saved') => void;
  onOpenBag: () => void;
}

export function HeaderNav({
  solid,
  entered,
  activeView,
  currency,
  bagCount,
  savedCount,
  onGoGallery,
  onGoList,
  onOpenSearch,
  onCycleCurrency,
  onOpenUtility,
  onOpenBag,
}: HeaderNavProps) {
  // Base index offset after the 5 masked text lines (2 hint + kicker + headline + link)
  const delayFor = (idx: number) => ({
    '--intro-delay': `${250 + (5 + idx) * 60}ms`,
  }) as React.CSSProperties;

  return (
    <header className={`nav ${solid ? 'is-solid' : ''} ${entered ? 'is-entered' : ''}`}>
      <button
        type="button"
        className="nav-logo nav-intro-item"
        style={delayFor(0)}
        onClick={onGoGallery}
      >
        Zestwell
      </button>

      <nav className="nav-links" aria-label="Main navigation">
        <button
          type="button"
          className={`nav-link nav-intro-item ${activeView === 'gallery' ? 'is-active' : ''}`}
          style={delayFor(1)}
          onClick={onGoGallery}
        >
          Index
        </button>
        <button
          type="button"
          className={`nav-link nav-intro-item ${activeView === 'list' ? 'is-active' : ''}`}
          style={delayFor(2)}
          onClick={onGoList}
        >
          Shop
        </button>
        <button
          type="button"
          className="nav-link nav-intro-item"
          style={delayFor(3)}
          onClick={() => onOpenUtility('info')}
        >
          Info
        </button>
        <button
          type="button"
          className="nav-link nav-intro-item"
          style={delayFor(4)}
          onClick={() => onOpenUtility('auctions')}
        >
          Auctions
        </button>
        <button
          type="button"
          className="nav-link nav-intro-item"
          style={delayFor(5)}
          onClick={() => onOpenUtility('help')}
        >
          Help
        </button>
      </nav>

      <div className="nav-right">
        <button
          type="button"
          className="search-pill nav-intro-item"
          style={delayFor(6)}
          onClick={onOpenSearch}
          aria-label="Search prints (Command K)"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ width: 'calc(12 * var(--u))', height: 'calc(12 * var(--u))', flexShrink: 0 }}
          >
            <circle cx="11" cy="11" r="7.5" />
            <path d="M20 20l-3.8-3.8" />
          </svg>
          <span className="search-pill-text">Search…</span>
          <kbd className="search-kbd">⌘K</kbd>
        </button>

        <button
          type="button"
          className="currency-pill nav-intro-item"
          style={delayFor(7)}
          onClick={onCycleCurrency}
          aria-label={`Currency ${currency}, click to switch`}
        >
          <span>{currency}</span>
          <svg
            width="8"
            height="8"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2.5 4.5L6 8l3.5-3.5" />
          </svg>
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-account nav-intro-item"
          style={delayFor(8)}
          onClick={() => onOpenUtility('account')}
          aria-label="Account"
        >
          <svg
            className="nav-icon-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
          </svg>
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-heart nav-intro-item"
          style={delayFor(9)}
          onClick={() => onOpenUtility('saved')}
          aria-label={`Saved prints (${savedCount})`}
        >
          <svg
            className="nav-icon-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20.4s-7-4.6-9.2-8.7C1 8.4 2.7 4.5 6.4 4.5c2.2 0 4 1.2 5.6 3.1 1.6-1.9 3.4-3.1 5.6-3.1 3.7 0 5.4 3.9 3.6 7.2-2.2 4.1-9.2 8.7-9.2 8.7z" />
          </svg>
        </button>

        <button
          type="button"
          className="nav-icon-btn nav-icon-bag nav-intro-item"
          style={delayFor(10)}
          onClick={onOpenBag}
          aria-label={`Shopping bag (${bagCount} items)`}
          data-testid="bag-button"
        >
          <svg
            className="nav-icon-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 7h12l1 13H5L6 7z" />
            <path d="M9 7V6a3 3 0 0 1 6 0v1" />
          </svg>
          {bagCount > 0 && (
            <span className="bag-badge" data-testid="bag-badge">
              {bagCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
