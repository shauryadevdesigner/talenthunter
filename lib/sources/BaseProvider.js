/**
 * BaseProvider defines the interface that all data sources must implement.
 * This ensures the Discovery Engine can query various platforms (GitHub, StackOverflow, etc.)
 * in a uniform way without changing the core orchestration logic.
 */
export class BaseProvider {
  /**
   * Identifies the data source (e.g., 'github').
   * @returns {string}
   */
  get name() {
    throw new Error('Provider must implement a name getter');
  }

  /**
   * Search for users based on structured intent.
   * @param {Object} intent - The structured search intent parsed by the AI.
   * @param {string[]} intent.roles - e.g., ['React Developer', 'Frontend Engineer']
   * @param {string[]} intent.locations - e.g., ['Canada']
   * @param {string[]} intent.skills - e.g., ['React', 'TypeScript']
   * @param {string} intent.seniority - e.g., 'Senior'
   * @returns {Promise<Array<{ sourceId: string, profileUrl: string, basicInfo: any }>>}
   */
  async searchUsers(intent) {
    throw new Error('Provider must implement searchUsers(intent)');
  }

  /**
   * Fetch detailed public information about a specific user.
   * @param {string} sourceId - The provider-specific ID for the user.
   * @returns {Promise<Object>} The raw detailed data collected from this source.
   */
  async fetchCandidateDetails(sourceId) {
    throw new Error('Provider must implement fetchCandidateDetails(sourceId)');
  }
}
