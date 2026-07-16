import { BaseProvider } from './BaseProvider';

export class GitHubProvider extends BaseProvider {
  get name() {
    return 'github';
  }

  _getHeaders() {
    const headers = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'TalentHunter-AI-MVP'
    };
    
    // Use the authenticated token to avoid strict GitHub rate limits (60 req/hr vs 5000 req/hr)
    if (process.env.GITHUB_TOKEN) {
      headers['Authorization'] = `Bearer ${process.env.GITHUB_TOKEN}`;
    }
    
    return headers;
  }

  /**
   * Helper to construct a GitHub search query string.
   */
  _buildSearchQuery(intent) {
    const parts = [];

    if (intent.skills && intent.skills.length > 0) {
      const skillsQuery = intent.skills.map(s => s.toLowerCase()).join(' ');
      parts.push(skillsQuery);
    }

    if (intent.locations && intent.locations.length > 0) {
      intent.locations.forEach(loc => {
        parts.push(`location:"${loc}"`);
      });
    }
    
    parts.push('type:user');
    return parts.join(' ');
  }

  async searchUsers(intent) {
    const query = this._buildSearchQuery(intent);
    const url = `https://api.github.com/search/users?q=${encodeURIComponent(query)}&per_page=15`;
    
    try {
      const response = await fetch(url, { headers: this._getHeaders() });
      
      if (!response.ok) {
        throw new Error(`GitHub API Error: ${response.statusText} (${response.status})`);
      }

      const data = await response.json();
      
      if (!data.items) return [];

      return data.items.map(item => ({
        sourceId: item.login,
        profileUrl: item.html_url,
        basicInfo: item
      }));
    } catch (error) {
      console.error('GitHub searchUsers error:', error);
      throw error;
    }
  }

  async fetchCandidateDetails(sourceId) {
    const username = sourceId;
    const headers = this._getHeaders();

    try {
      // Fetch user profile
      const userRes = await fetch(`https://api.github.com/users/${username}`, { headers });
      const userData = userRes.ok ? await userRes.json() : null;

      if (!userData) return null;

      // Fetch recent repos (up to 10 for analysis)
      const reposRes = await fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=10`, { headers });
      const reposData = reposRes.ok ? await reposRes.json() : [];

      // Extract relevant data points
      return {
        identity: {
          name: userData.name,
          username: userData.login,
          location: userData.location,
          company: userData.company,
          bio: userData.bio,
          blog: userData.blog,
        },
        stats: {
          public_repos: userData.public_repos,
          followers: userData.followers,
          following: userData.following,
          created_at: userData.created_at,
        },
        recentActivity: reposData.map(repo => ({
          name: repo.name,
          description: repo.description,
          language: repo.language,
          stars: repo.stargazers_count,
          forks: repo.forks_count,
          updated_at: repo.updated_at,
          topics: repo.topics || []
        }))
      };
    } catch (error) {
      console.error(`GitHub fetchCandidateDetails error for ${username}:`, error);
      throw error;
    }
  }
}
