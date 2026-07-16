import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { GitHubProvider } from '../sources/GitHubProvider.js';
import { GoogleSearchProvider } from '../sources/GoogleSearchProvider.js';

export const AI_MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash';

export class DiscoveryEngine {
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY || '';
    if (apiKey) {
      this.ai = new GoogleGenerativeAI(apiKey);
    } else {
      console.warn("WARNING: GEMINI_API_KEY is not set.");
    }
    
    this.providers = [new GitHubProvider(), new GoogleSearchProvider()];
  }

  async withRetry(operation, maxRetries = 2) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (error.message.includes('429') && attempt < maxRetries) {
          let delayMs = 10000; // default 10s
          const retryMatch = error.message.match(/retry in ([\d\.]+)s/);
          if (retryMatch && retryMatch[1]) {
            delayMs = Math.ceil(parseFloat(retryMatch[1]) * 1000) + 1000; // add 1s buffer
          }
          console.warn(`[AI Rate Limit] Hit 429. Retrying in ${delayMs / 1000}s (Attempt ${attempt}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        } else {
          throw error;
        }
      }
    }
  }

  async parseIntent(query) {
    console.log(`[Intent Parsing] Starting intent extraction for query: "${query}"`);
    
    if (!this.ai) {
      throw new Error("GEMINI_API_KEY is missing. Cannot parse intent.");
    }

    const model = this.ai.getGenerativeModel({
      model: AI_MODEL_NAME,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            roles: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            locations: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            skills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            seniority: { type: SchemaType.STRING, nullable: true },
            interview: { type: SchemaType.BOOLEAN, nullable: true }
          },
          required: ["roles", "locations", "skills"]
        }
      }
    });

    const prompt = `
      You are a technical recruiter AI. Analyze the following hiring request and extract structured search parameters.
      Request: "${query}"
      The request may ask for senior developers who can also conduct interviews. Set "interview" to true if interviewers are requested.
      Return a JSON object matching the schema.
    `;

    try {
      const result = await this.withRetry(() => model.generateContent(prompt));
      const intent = JSON.parse(result.response.text());
      console.log(`[Intent Parsing] Success:`, JSON.stringify(intent));
      return intent;
    } catch (e) {
      console.error('[Intent Parsing] Fatal Error:', e);
      throw new Error(`Intent parsing failed: ${e.message}`);
    }
  }

  async searchCandidates(intent) {
    console.log(`[Data Source Search] Starting search for intent...`);
    let allCandidates = [];
    
    for (const provider of this.providers) {
      try {
        console.log(`[Data Source Search] Querying provider: ${provider.name}`);
        const searchResults = await provider.searchUsers(intent);
        const topResults = searchResults.slice(0, 3); 
        console.log(`[Data Source Search] Found ${topResults.length} candidates from ${provider.name}. Fetching details...`);
        
        for (const res of topResults) {
          const details = await provider.fetchCandidateDetails(res.sourceId);
          if (details) {
            allCandidates.push({
              provider: provider.name,
              sourceId: res.sourceId,
              profileUrl: res.profileUrl,
              rawDetails: details
            });
          }
        }
      } catch (err) {
        console.error(`[GitHub Search] Error with provider ${provider.name}:`, err);
        throw new Error(`Search failed for provider ${provider.name}: ${err.message}`);
      }
    }
    console.log(`[Data Source Search] Total candidates collected: ${allCandidates.length}`);
    return allCandidates;
  }

  async evaluateCandidate(candidateData, intent) {
    console.log(`[Candidate Evaluation] Evaluating candidate: ${candidateData.sourceId}`);

    if (!this.ai) {
      throw new Error("GEMINI_API_KEY is missing. Cannot evaluate candidate.");
    }

    const model = this.ai.getGenerativeModel({
      model: AI_MODEL_NAME,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            score: { type: SchemaType.NUMBER, description: "1-100 score" },
            seniority: { type: SchemaType.STRING, description: "Estimated seniority level" },
            technicalStrength: { type: SchemaType.STRING },
            primaryTechnologies: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
            summary: { type: SchemaType.STRING, description: "Concise recruiter-friendly summary" },
            rankingExplanation: { type: SchemaType.STRING, description: "Why this candidate received their score" }
          },
          required: ["score", "seniority", "summary", "rankingExplanation", "technicalStrength", "primaryTechnologies"]
        }
      }
    });

    const prompt = `
      You are an expert technical recruiter evaluating a candidate based on their public GitHub data.
      The original hiring intent was: ${JSON.stringify(intent)}.
      Candidate Data: ${JSON.stringify(candidateData.rawDetails)}
      
      Generate a professional talent report evaluating their technical strength, seniority, and matching score (1-100) based ONLY on the evidence provided.
      Do not invent any information. If data is sparse, give a lower confidence score.
    `;

    try {
      const result = await this.withRetry(() => model.generateContent(prompt));
      const assessment = JSON.parse(result.response.text());
      console.log(`[Candidate Evaluation] Success for ${candidateData.sourceId} (Score: ${assessment.score})`);
      
      return {
        identity: candidateData.rawDetails.identity,
        profileUrl: candidateData.profileUrl,
        technicalOverview: {
          primaryTechnologies: assessment.primaryTechnologies,
          stats: candidateData.rawDetails.stats
        },
        aiAssessment: assessment
      };
    } catch (e) {
      console.error(`[Candidate Evaluation] Fatal Error for ${candidateData.sourceId}:`, e);
      throw new Error(`Candidate evaluation failed for ${candidateData.sourceId}: ${e.message}`);
    }
  } // end evaluateCandidate

  // Helper to filter senior interviewers and exclude big companies
  applyInterviewFilters(candidates, intent) {
    // If the user didn't request interviewers, return original list
    if (!intent.interview) return candidates;

    const bigCompanies = [
      'Google', 'Microsoft', 'Amazon', 'Meta', 'Apple', 'Netflix', 'Adobe',
      'Oracle', 'IBM', 'Salesforce', 'Twitter', 'LinkedIn', 'GitHub', 'Facebook'
    ];

    const interviewKeywords = ['interview', 'mentor', 'coach', 'hiring', 'recruiter', 'staff engineer', 'lead'];

    return candidates.filter(c => {
      // Must be senior level
      const senior = c.aiAssessment?.seniority?.toLowerCase().includes('senior');

      // Must contain interview keyword in bio or summary
      const bio = c.identity?.bio || '';
      const summary = c.aiAssessment?.summary || '';
      const hasKeyword = interviewKeywords.some(k => (bio + ' ' + summary).toLowerCase().includes(k));

      // Exclude big companies
      const company = c.identity?.company || '';
      const isBig = bigCompanies.some(bc => company.toLowerCase().includes(bc.toLowerCase()));

      return senior && hasKeyword && !isBig;
    });
  }

  async runDiscovery(query) {
    console.log(`\n=== DISCOVERY PIPELINE STARTED ===`);
    console.log(`[Config] Using AI Model: ${AI_MODEL_NAME}`);
    
    // 1. Understand Intent
    const intent = await this.parseIntent(query);
    
    // 2. Search & Collect Raw Data
    const rawCandidates = await this.searchCandidates(intent);
    
    // 3. Evaluate & Structure
    const evaluatedCandidates = [];
    for (const raw of rawCandidates) {
      const evaluation = await this.evaluateCandidate(raw, intent);
      if (evaluation) {
        evaluatedCandidates.push(evaluation);
      }
    }

    // 4. Apply interview & seniority filters (if requested)
    const filteredCandidates = this.applyInterviewFilters(evaluatedCandidates, intent);
    console.log(`[Filtering] ${filteredCandidates.length} candidates remain after applying interview and seniority filters.`);

    // 5. Rank Candidates
    console.log(`[Ranking] Sorting ${filteredCandidates.length} evaluated candidates by score...`);
    filteredCandidates.sort((a, b) => (b.aiAssessment?.score || 0) - (a.aiAssessment?.score || 0));
    console.log(`[Ranking] Top candidate score: ${filteredCandidates[0]?.aiAssessment?.score || 'N/A'}`);

    console.log(`=== DISCOVERY PIPELINE COMPLETED \n`);

    return {
      intent,
      results: filteredCandidates
    };
  }
}
