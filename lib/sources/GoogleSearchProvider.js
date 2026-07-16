import { BaseProvider } from './BaseProvider';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';

export class GoogleSearchProvider extends BaseProvider {
  constructor() {
    super();
    const apiKey = process.env.GEMINI_API_KEY || '';
    if (apiKey) {
      this.ai = new GoogleGenerativeAI(apiKey);
    }
  }

  get name() {
    return 'google';
  }

  async searchUsers(intent) {
    if (!this.ai) {
      console.warn('[Google Search Provider] Gemini API key missing. Skipping search.');
      return [];
    }

    const model = this.ai.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
      tools: [{ googleSearch: {} }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            candidates: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  name: { type: SchemaType.STRING },
                  username: { type: SchemaType.STRING, description: "Social handle or username if available" },
                  profileUrl: { type: SchemaType.STRING, description: "URL to their profile (GitHub, LinkedIn, personal website, etc.)" },
                  location: { type: SchemaType.STRING },
                  title: { type: SchemaType.STRING }
                },
                required: ["name", "profileUrl"]
              }
            }
          },
          required: ["candidates"]
        }
      }
    });

    const query = `
      Search online for public developer profiles matching this intent:
      Roles: ${intent.roles ? intent.roles.join(', ') : ''}
      Locations: ${intent.locations ? intent.locations.join(', ') : ''}
      Skills: ${intent.skills ? intent.skills.join(', ') : ''}
      
      Look for actual public LinkedIn profiles, GitHub profiles, portfolio websites, or personal blogs.
      Return up to 3 candidate objects.
    `;

    try {
      console.log('[Google Search Provider] Performing Google Search grounding for candidates...');
      const result = await model.generateContent(query);
      const text = result.response.text();
      const data = JSON.parse(text);
      
      if (!data.candidates) return [];

      return data.candidates.map(c => ({
        sourceId: c.profileUrl, // Use the profile URL as a unique ID
        profileUrl: c.profileUrl,
        basicInfo: c
      }));
    } catch (error) {
      console.error('[Google Search Provider] searchUsers error:', error);
      return [];
    }
  }

  async fetchCandidateDetails(sourceId) {
    if (!this.ai) return null;

    const model = this.ai.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
      tools: [{ googleSearch: {} }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            name: { type: SchemaType.STRING },
            username: { type: SchemaType.STRING, nullable: true },
            location: { type: SchemaType.STRING, nullable: true },
            company: { type: SchemaType.STRING, nullable: true },
            bio: { type: SchemaType.STRING, nullable: true },
            blog: { type: SchemaType.STRING, nullable: true },
            skills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } }
          },
          required: ["name"]
        }
      }
    });

    const prompt = `
      Read this profile URL: "${sourceId}". Search Google if necessary to find details about this candidate.
      Structure their public professional details.
      Do not make up details. Only use verified public information.
    `;

    try {
      console.log(`[Google Search Provider] Fetching details via grounding for: ${sourceId}`);
      const result = await model.generateContent(prompt);
      const details = JSON.parse(result.response.text());

      return {
        identity: {
          name: details.name,
          username: details.username || sourceId.split('/').pop(),
          location: details.location || 'Unknown',
          company: details.company || 'Unknown',
          bio: details.bio || '',
          blog: details.blog || sourceId,
        },
        stats: {
          public_repos: 0,
          followers: 0,
          following: 0
        },
        recentActivity: (details.skills || []).map(skill => ({
          name: skill,
          language: skill
        }))
      };
    } catch (error) {
      console.error(`[Google Search Provider] fetchCandidateDetails error for ${sourceId}:`, error);
      return null;
    }
  }
}
