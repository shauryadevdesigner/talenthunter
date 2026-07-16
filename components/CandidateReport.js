export default function CandidateReport({ candidate }) {
  const { identity, profileUrl, aiAssessment, technicalOverview } = candidate;

  // Render a mock if AI didn't evaluate properly, otherwise use the assessment
  const score = aiAssessment?.score || 0;
  const scoreColor = score >= 80 ? 'var(--success)' : score >= 60 ? 'var(--warning)' : 'var(--text-muted)';

  return (
    <div style={{
      backgroundColor: 'var(--card-bg)',
      border: '1px solid var(--border)',
      borderRadius: '12px',
      padding: '1.5rem',
      marginBottom: '1.5rem',
      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem'
    }}>
      {/* Header / Identity */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 600 }}>{identity?.name || identity?.username || 'Unknown Developer'}</h2>
          <p style={{ margin: '0.25rem 0 0 0', color: 'var(--text-muted)', display: 'flex', gap: '0.75rem' }}>
            <span>@{identity?.username}</span>
            {identity?.location && <span>• {identity.location}</span>}
            {identity?.company && <span>• {identity.company}</span>}
          </p>
        </div>
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'flex-end' 
        }}>
          <div style={{ 
            fontSize: '2rem', 
            fontWeight: 800, 
            color: scoreColor,
            lineHeight: 1
          }}>
            {score}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.25rem' }}>
            AI MATCH
          </div>
        </div>
      </div>

      {/* AI Summary */}
      <div style={{
        backgroundColor: 'var(--background)',
        padding: '1rem',
        borderRadius: '8px',
        borderLeft: `4px solid ${scoreColor}`
      }}>
        <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          AI Assessment
        </h4>
        <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.6 }}>
          {aiAssessment?.summary || "Summary not available."}
        </p>
        <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Why this score: {aiAssessment?.rankingExplanation || "Explanation not available."}
        </p>
      </div>

      {/* Technical Overview & Details */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Estimated Seniority</h4>
          <div style={{ fontWeight: 500 }}>{aiAssessment?.seniority || "Unknown"}</div>
        </div>
        <div>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Technical Strength</h4>
          <div style={{ fontWeight: 500 }}>{aiAssessment?.technicalStrength || "Unknown"}</div>
        </div>
        <div>
          <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem', color: 'var(--text-muted)' }}>Primary Stack</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
            {technicalOverview?.primaryTechnologies?.map(tech => (
              <span key={tech} style={{ 
                backgroundColor: 'var(--background)', 
                padding: '0.125rem 0.5rem', 
                borderRadius: '4px',
                fontSize: '0.875rem',
                border: '1px solid var(--border)'
              }}>
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
        <a 
          href={profileUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            padding: '0.5rem 1rem',
            color: 'var(--foreground)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '0.875rem',
            fontWeight: 500
          }}
        >
          View Profile
        </a>
        <button style={{
          padding: '0.5rem 1rem',
          backgroundColor: 'var(--foreground)',
          color: 'var(--background)',
          borderRadius: '6px',
          fontSize: '0.875rem',
          fontWeight: 500
        }}>
          Save Candidate
        </button>
      </div>
    </div>
  );
}
