"use client";

import { useState } from 'react';
import CandidateReport from '../components/CandidateReport';

export default function Home() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(''); // e.g. "Parsing intent...", "Searching...", etc.

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setResults(null);
    setError(null);
    setStatus('Parsing natural language intent...');

    try {
      // Small artificial delays just for the UI to feel like an agent working
      setTimeout(() => setStatus('Searching data sources for top candidates...'), 1000);
      setTimeout(() => setStatus('Collecting and deeply evaluating candidate profiles...'), 3500);

      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });

      if (!res.ok) {
        let errMsg = 'Failed to fetch candidates';
        try {
          const errData = await res.json();
          if (errData.error) errMsg = errData.error;
        } catch (e) {}
        throw new Error(errMsg);
      }

      const data = await res.json();
      setStatus('');
      setResults(data);
    } catch (err) {
      setError(err.message);
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container min-h-screen flex-col items-center" style={{ padding: '4rem 1.5rem', display: 'flex' }}>
      {/* Header Section */}
      <div style={{ textAlign: 'center', marginBottom: '3rem', width: '100%', maxWidth: '800px' }}>
        <h1 style={{ fontSize: '3rem', marginBottom: '1rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          TalentHunter AI
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.25rem', margin: 0 }}>
          Describe the engineer you need. Our AI agent will discover, evaluate, and rank the best public profiles.
        </p>
      </div>
      
      {/* Search Bar */}
      <form onSubmit={handleSearch} style={{ width: '100%', maxWidth: '800px', display: 'flex', gap: '0.5rem', marginBottom: '3rem' }}>
        <input 
          type="text" 
          placeholder="e.g. Find senior React developers in Canada"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={loading}
          style={{
            flex: 1,
            padding: '1.25rem 1.5rem',
            fontSize: '1.125rem',
            borderRadius: '12px',
            border: '1px solid var(--border)',
            outline: 'none',
            boxShadow: '0 4px 12px -2px rgba(0,0,0,0.05)',
            backgroundColor: 'var(--card-bg)',
            color: 'var(--foreground)'
          }}
        />
        <button 
          type="submit"
          disabled={loading || !query.trim()}
          style={{
            padding: '0 2.5rem',
            backgroundColor: 'var(--primary)',
            color: 'white',
            fontWeight: 600,
            fontSize: '1.125rem',
            borderRadius: '12px',
            transition: 'background-color 0.2s',
            opacity: (loading || !query.trim()) ? 0.7 : 1
          }}
        >
          {loading ? 'Hunting...' : 'Search'}
        </button>
      </form>

      {/* Loading / Status State */}
      {loading && (
        <div style={{ textAlign: 'center', marginBottom: '2rem', color: 'var(--primary)', fontWeight: 500 }}>
          <div style={{ marginBottom: '1rem', fontSize: '1.5rem' }}>🤖</div>
          <div>{status}</div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div style={{ color: 'var(--warning)', marginBottom: '2rem', padding: '1rem', backgroundColor: 'var(--card-bg)', borderRadius: '8px', border: '1px solid var(--warning)' }}>
          {error}
        </div>
      )}

      {/* Results Section */}
      {results && results.results && (
        <div style={{ width: '100%', maxWidth: '800px' }}>
          <div style={{ marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>
              Found {results.results.length} Candidates
            </h3>
            <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Intent extracted: {results.intent.roles.join(', ')} • {results.intent.skills.join(', ')} • {results.intent.locations.join(', ')}
            </p>
          </div>

          {results.results.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No candidates found matching this intent.</p>
          ) : (
            results.results.map((candidate, idx) => (
              <CandidateReport key={candidate.sourceId || idx} candidate={candidate} />
            ))
          )}
        </div>
      )}
    </div>
  );
}
