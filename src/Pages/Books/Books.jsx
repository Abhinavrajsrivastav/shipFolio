import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSprintStore } from '../Launchpad/sprintStore';
import '../Launchpad/Launchpad.css';
import './Books.css';

const TOPICS = [
  { title: 'Web development', icon: '🌐', items: ['React', 'Node.js', 'Full-stack web development', 'Django', 'Spring Boot', 'TypeScript', 'System design for web apps'] },
  { title: 'Programming languages', icon: '💻', items: ['JavaScript', 'Python', 'Java', 'C++', 'Go', 'Rust', 'Kotlin'] },
  { title: 'Data & AI', icon: '🧠', items: ['Machine learning', 'Deep learning', 'Data visualization', 'Statistics for data science', 'Natural language processing', 'LLM applications'] },
  { title: 'Career & craft', icon: '🚀', items: ['Cracking the coding interview', 'Clean code', 'Software architecture', 'Product management', 'UI/UX design', 'Cloud computing'] },
];

const MAX_RESULTS = 24;
// Without a key, requests share Google's global anonymous quota, which often runs out.
const BOOKS_KEY = process.env.REACT_APP_Google_Books_Key;

async function searchBooks(q) {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&printType=books&orderBy=relevance&maxResults=${MAX_RESULTS}&langRestrict=en${BOOKS_KEY ? `&key=${BOOKS_KEY}` : ''}`;
  const res = await fetch(url);
  if (res.status === 429) {
    throw new Error(BOOKS_KEY
      ? "Shipfolio's Google Books quota is used up for today. Please try again tomorrow."
      : 'Google Books is limiting anonymous searches right now. Try again later, or add REACT_APP_Google_Books_Key to .env.');
  }
  if (!res.ok) throw new Error('Could not reach Google Books. Check your connection and try again.');
  const data = await res.json();
  return (data.items || []).map((b) => {
    const v = b.volumeInfo || {};
    return {
      id: b.id,
      title: v.title || 'Untitled',
      subtitle: v.subtitle || '',
      authors: v.authors || [],
      year: (v.publishedDate || '').slice(0, 4),
      pages: v.pageCount,
      rating: v.averageRating,
      ratings: v.ratingsCount,
      description: v.description || '',
      cover: (v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || '').replace(/^http:/, 'https:'),
      infoLink: v.infoLink,
      previewLink: v.previewLink,
    };
  });
}

function BookCard({ book }) {
  return (
    <article className="bk-card">
      <div className="bk-cover">
        {book.cover ? <img src={book.cover} alt="" loading="lazy" /> : <span aria-hidden="true">📘</span>}
      </div>
      <div className="bk-body">
        <h3 title={book.title}>{book.title}</h3>
        {book.authors.length > 0 && <p className="bk-authors">{book.authors.slice(0, 2).join(', ')}{book.authors.length > 2 ? ' et al.' : ''}</p>}
        <div className="bk-meta">
          {book.rating && <span>⭐ {book.rating}{book.ratings ? ` (${book.ratings})` : ''}</span>}
          {book.year && <span>{book.year}</span>}
          {book.pages && <span>{book.pages} pages</span>}
        </div>
        {book.description && <p className="bk-desc">{book.description}</p>}
        <div className="bk-actions">
          {book.infoLink && <a className="lp-btn" href={book.infoLink} target="_blank" rel="noopener noreferrer">View book</a>}
          {book.previewLink && <a className="lp-btn ghost" href={book.previewLink} target="_blank" rel="noopener noreferrer">Preview</a>}
        </div>
      </div>
    </article>
  );
}

const Books = () => {
  const { state } = useSprintStore();
  const stack = state.sprint?.stack || [];
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');
  const [books, setBooks] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const resultsRef = useRef(null);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const run = async (q) => {
    const term = q.trim();
    if (!term) return;
    setActive(term);
    setLoading(true);
    setError('');
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    try {
      setBooks(await searchBooks(term));
    } catch (err) {
      setError(err.message);
      setBooks([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp-page">
      <div className="lp-glow" aria-hidden="true" />
      <div className="bk-wrap">
        <header className="bk-header">
          <div className="lp-eyebrow">Books</div>
          <h1 className="lp-title">Read what helps you <span className="lp-grad">ship.</span></h1>
          <p className="lp-sub">Search millions of books, or start from what your Build Sprint actually uses.</p>

          <form className="bk-search" onSubmit={(e) => { e.preventDefault(); run(query); }}>
            <span className="bk-search-icon" aria-hidden="true">🔎</span>
            <input className="bk-search-input" aria-label="Search books" placeholder="Search books, topics or authors…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="lp-btn" type="submit" disabled={!query.trim() || loading}>Search</button>
          </form>
        </header>

        {stack.length > 0 && (
          <section className="lp-panel bk-sprint">
            <div>
              <h2>📌 For your sprint: {state.sprint.projectName}</h2>
              <p className="lp-muted">Books for the stack you're building with right now.</p>
            </div>
            <div className="bk-chips">
              {stack.map((t) => (
                <button key={t} type="button" className={`bk-chip hot ${active === t ? 'active' : ''}`} onClick={() => { setQuery(t); run(t); }}>{t}</button>
              ))}
            </div>
          </section>
        )}
        {stack.length === 0 && (
          <div className="bk-nosprint">💡 <Link to="/launchpad">Start a Build Sprint</Link> and we'll suggest books for exactly the stack you're using.</div>
        )}

        <section className="bk-topics">
          {TOPICS.map((g) => (
            <div key={g.title} className="lp-panel bk-topic">
              <h2><span aria-hidden="true">{g.icon}</span>{g.title}</h2>
              <div className="bk-chips">
                {g.items.map((t) => (
                  <button key={t} type="button" className={`bk-chip ${active === t ? 'active' : ''}`} onClick={() => { setQuery(t); run(t); }}>{t}</button>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section ref={resultsRef} className="bk-results" aria-live="polite">
          {error && !loading && (
            <div className="lp-panel bk-error" role="alert"><span aria-hidden="true">⚠️</span><p>{error}</p></div>
          )}
          {(loading || (books && !error)) && (
            <div className="bk-results-head">
              <h2>{loading ? `Searching “${active}”…` : `Results for “${active}”`}</h2>
              {!loading && books && <span className="lp-chip">{books.length} books</span>}
            </div>
          )}
          {loading && (
            <div className="bk-grid">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="bk-card skeleton" />)}
            </div>
          )}
          {!loading && !error && books && books.length === 0 && (
            <div className="lp-panel bk-empty">No books found for “{active}”. Try a broader topic.</div>
          )}
          {!loading && books && books.length > 0 && (
            <div className="bk-grid">
              {books.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Books;
