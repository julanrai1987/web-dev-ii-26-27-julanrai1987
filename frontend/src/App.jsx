import './App.css'
import {useEffect, useMemo, useState} from "react";
import {CATEGORIES, POSTCODE_STORAGE_KEY} from "./contants.js";
import TipCard from "./components/TipCard.jsx";
import NewTipForm from "./components/NewTipForm.jsx";
import PostDetails from "./components/PostDetails.jsx";
import {
  addComment,
  createPost,
  fetchPosts,
  verifyOrExpirePost,
} from './api/posts';

function getInitialFilters() {
  const params = new URLSearchParams(window.location.search);
  const urlCategory = params.get('category') || '';
  const urlSort = params.get('sort') === 'top' ? 'top' : 'recent';
  const hasUrlArea = params.has('area');
  const savedArea = localStorage.getItem(POSTCODE_STORAGE_KEY) || '';
  const initialArea = hasUrlArea ? params.get('area') || '' : savedArea;

  return {
    category: CATEGORIES.includes(urlCategory) ? urlCategory : '',
    area: initialArea.toUpperCase(),
    sort: urlSort,
  };
}


function App() {
  const initial = useMemo(() => getInitialFilters(), []);

  const [category, setCategory] = useState(initial.category);
  const [area, setArea] = useState(initial.area);
  const [sort, setSort] = useState(initial.sort);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');

  const [selectedPostId, setSelectedPostId] = useState(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [tabletFiltersOpen, setTabletFiltersOpen] = useState(false);

  const selectedPost = useMemo(
      () => posts.find((p) => p.id === selectedPostId) || null,
      [posts, selectedPostId]
  );

  useEffect(() => {
    if (!showNewForm && !selectedPostId) return;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        if (showNewForm) {
          setShowNewForm(false);
        } else if (selectedPostId) {
          setSelectedPostId(null);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showNewForm, selectedPostId]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (area.trim()) params.set('area', area.trim().toUpperCase());
    if (sort !== 'recent') params.set('sort', sort);

    const queryString = params.toString();
    const nextUrl = queryString
        ? `${window.location.pathname}?${queryString}`
        : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);

    if (area.trim()) {
      localStorage.setItem(POSTCODE_STORAGE_KEY, area.trim().toUpperCase());
    } else {
      localStorage.removeItem(POSTCODE_STORAGE_KEY);
    }
  }, [category, area, sort]);

  useEffect(() => {
    let cancelled = false;

    fetchPosts({ category, area: area.trim(), sort })
        .then((data) => {
          if (!cancelled) {
            setPosts(data);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setErrorBanner(err.message || 'Failed to load community tips.');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });

    return () => {
      cancelled = true;
    };
  }, [category, area, sort]);

  const stats = useMemo(() => {
    const activeCount = posts.filter((p) => !p.isExpired).length;
    const totalVerifications = posts.reduce((sum, p) => sum + (p.verifiedCount || 0), 0);
    return {
      total: posts.length,
      activeCount,
      totalVerifications,
    };
  }, [posts]);

  async function handleVerify(post) {
    const previousPosts = posts;
    const optimisticTime = new Date().toISOString();

    setErrorBanner('');
    setPosts((current) =>
        current.map((item) =>
            item.id === post.id
                ? {
                  ...item,
                  verifiedCount: item.verifiedCount + 1,
                  lastVerifiedAt: optimisticTime,
                }
                : item
        )
    );

    try {
      const updated = await verifyOrExpirePost(post.id, 'verify');
      setPosts((current) =>
          current.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setPosts(previousPosts);
      setErrorBanner(
          `Could not verify "${post.title}". Rolled back change (${err.message}).`
      );
    }
  }

  async function handleToggleExpire(post) {
    setErrorBanner('');
    try {
      const updated = await verifyOrExpirePost(post.id, 'expire');
      setPosts((current) =>
          current.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setErrorBanner(err.message || 'Could not update tip status.');
    }
  }

  async function handleCreatePost(payload) {
    const created = await createPost(payload);
    setPosts((current) => [created, ...current]);
    setShowNewForm(false);
    setSelectedPostId(created.id);
  }

  async function handleAddComment(postId, commentPayload) {
    const createdComment = await addComment(postId, commentPayload);
    setPosts((current) =>
        current.map((item) =>
            item.id === postId
                ? { ...item, comments: [...(item.comments || []), createdComment] }
                : item
        )
    );
  }

  function clearFilters() {
    setCategory('');
    setArea('');
    setSort('recent');
  }
  return (
      <div className="app-shell">
        <header className="top-bar">
          <div className="top-bar__brand">
            <span className="brand-mark" aria-hidden="true">£</span>
            <div>
              <h1>Local Cost-Cutting &amp; Swap Board</h1>
              <p className="brand-subtitle">UK community-verified savings, warm hubs &amp; swaps</p>
            </div>
          </div>

          <div className="top-bar__actions">
            <button
                type="button"
                className="btn-primary desktop-tablet-post-btn"
                onClick={() => setShowNewForm(true)}
            >
              + Post Tip
            </button>
          </div>
        </header>

        <div className="mobile-controls">
          <div className="mobile-chips" role="tablist" aria-label="Categories">
            <button
                type="button"
                className={`chip ${category === '' ? 'chip--active' : ''}`}
                onClick={() => setCategory('')}
            >
              All
            </button>
            {CATEGORIES.map((cat) => (
                <button
                    key={cat}
                    type="button"
                    className={`chip ${category === cat ? 'chip--active' : ''}`}
                    onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
            ))}
          </div>
          <div className="mobile-subfilters">
            <input
                type="search"
                className="postcode-input"
                placeholder="Postcode (e.g. BA1)"
                value={area}
                maxLength={6}
                onChange={(e) => setArea(e.target.value.toUpperCase())}
                aria-label="Filter by postcode area"
            />
            <select
                className="sort-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort tips"
            >
              <option value="recent">Recent</option>
              <option value="top">Most Verified</option>
            </select>
          </div>
        </div>

        <div className="tablet-filter-bar">
          <div className="tablet-filter-bar__summary">
            <button
                type="button"
                className="btn-secondary"
                onClick={() => setTabletFiltersOpen((prev) => !prev)}
                aria-expanded={tabletFiltersOpen}
            >
              {tabletFiltersOpen ? 'Hide Filters ▲' : 'Filters & Sort ▼'}
            </button>
            <span className="filter-summary-text">
            {category || 'All categories'}
              {area ? ` • ${area}` : ''} • {sort === 'top' ? 'Most Verified' : 'Most Recent'}
          </span>
          </div>

          {tabletFiltersOpen && (
              <div className="tablet-filter-bar__panel">
                <div className="filter-chips-wrap">
                  <button
                      type="button"
                      className={`chip ${category === '' ? 'chip--active' : ''}`}
                      onClick={() => setCategory('')}
                  >
                    All
                  </button>
                  {CATEGORIES.map((cat) => (
                      <button
                          key={cat}
                          type="button"
                          className={`chip ${category === cat ? 'chip--active' : ''}`}
                          onClick={() => setCategory(cat)}
                      >
                        {cat}
                      </button>
                  ))}
                </div>
                <div className="tablet-filter-bar__inputs">
                  <input
                      type="search"
                      className="postcode-input"
                      placeholder="Postcode area (e.g. BA1, M1)"
                      value={area}
                      maxLength={6}
                      onChange={(e) => setArea(e.target.value.toUpperCase())}
                  />
                  <select
                      className="sort-select"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="recent">Recently Verified</option>
                    <option value="top">Most Verified</option>
                  </select>
                  {(category || area || sort !== 'recent') && (
                      <button type="button" className="btn-link" onClick={clearFilters}>
                        Reset
                      </button>
                  )}
                </div>
              </div>
          )}
        </div>

        {errorBanner && (
            <div className="error-banner" role="alert">
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner('')} aria-label="Dismiss error">
                ✕
              </button>
            </div>
        )}

        {/* Main workspace: 3-zone on Desktop (>1024px), 2-col on Tablet, 1-col on Phone */}
        <div className={`workspace ${selectedPost ? 'workspace--drawer-open' : ''}`}>
          {/* Desktop persistent left sidebar */}
          <aside className="sidebar" aria-label="Filters and stats">
            <div className="sidebar-section">
              <h2>Categories</h2>
              <ul className="sidebar-nav">
                <li>
                  <button
                      type="button"
                      className={`sidebar-link ${category === '' ? 'sidebar-link--active' : ''}`}
                      onClick={() => setCategory('')}
                  >
                    All Categories
                  </button>
                </li>
                {CATEGORIES.map((cat) => (
                    <li key={cat}>
                      <button
                          type="button"
                          className={`sidebar-link ${category === cat ? 'sidebar-link--active' : ''}`}
                          onClick={() => setCategory(cat)}
                      >
                        {cat}
                      </button>
                    </li>
                ))}
              </ul>
            </div>

            <div className="sidebar-section">
              <h2>Postcode Area</h2>
              <input
                  type="search"
                  className="postcode-input"
                  placeholder="e.g. BA1, BS2, M1"
                  value={area}
                  maxLength={6}
                  onChange={(e) => setArea(e.target.value.toUpperCase())}
              />
              <p className="field-hint">Saved automatically for your next visit.</p>
            </div>

            <div className="sidebar-section">
              <h2>Sort By</h2>
              <select
                  className="sort-select"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
              >
                <option value="recent">Recently Verified</option>
                <option value="top">Most Verified</option>
              </select>
            </div>

            <div className="sidebar-section stats-card">
              <h2>Quick Stats</h2>
              <div className="stat-row">
                <span>Matching tips</span>
                <strong>{stats.total}</strong>
              </div>
              <div className="stat-row">
                <span>Active now</span>
                <strong>{stats.activeCount}</strong>
              </div>
              <div className="stat-row">
                <span>Total verifications</span>
                <strong>{stats.totalVerifications}</strong>
              </div>
            </div>

            {(category || area || sort !== 'recent') && (
                <button type="button" className="btn-secondary btn-full" onClick={clearFilters}>
                  Reset All Filters
                </button>
            )}
          </aside>

          <main className="feed-area">
            {loading ? (
                <div className="empty-state">Loading local tips...</div>
            ) : posts.length === 0 ? (
                <div className="empty-state">
                  <p>No tips match your current filters.</p>
                  <button type="button" className="btn-secondary" onClick={clearFilters}>
                    Clear Filters
                  </button>
                </div>
            ) : (
                <div className="feed-grid">
                  {posts.map((post) => (
                      <TipCard
                          key={post.id}
                          post={post}
                          isSelected={selectedPostId === post.id}
                          onSelect={(p) => setSelectedPostId(p.id)}
                          onVerify={handleVerify}
                          onToggleExpire={handleToggleExpire}
                      />
                  ))}
                </div>
            )}
          </main>

          {selectedPost && (
              <div
                  className="detail-overlay"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setSelectedPostId(null);
                  }}
              >
                <aside className="detail-drawer" aria-label="Post details and comments">
                  <PostDetails
                      post={selectedPost}
                      onClose={() => setSelectedPostId(null)}
                      onVerify={handleVerify}
                      onToggleExpire={handleToggleExpire}
                      onAddComment={handleAddComment}
                  />
                </aside>
              </div>
          )}
        </div>

        <button
            type="button"
            className="fab-post-tip"
            onClick={() => setShowNewForm(true)}
        >
          + Post Tip
        </button>

        {showNewForm && (
            <div
                className="modal-backdrop"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setShowNewForm(false);
                }}
            >
              <div className="modal-sheet" role="dialog" aria-modal="true" aria-label="Post a new tip">
                <NewTipForm
                    defaultArea={area}
                    onSubmit={handleCreatePost}
                    onCancel={() => setShowNewForm(false)}
                />
              </div>
            </div>
        )}
      </div>
  )
}

export default App
