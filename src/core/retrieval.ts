/**
 * Memory Search and Retrieval System
 * 
 * Implements semantic search, graph traversal, and natural language
 * query processing for memory retrieval.
 */

import { MemoryGraph } from './graph.js';
import { MemoryNode, SearchQuery, SearchResult, SearchFilters } from '../types/memory.js';
import { MemoryStorage } from '../storage/persistence.js';
import { EmbeddingService } from './embeddings.js';
import { logger } from '../utils/logger.js';

export class MemoryRetrieval {
  private graph: MemoryGraph;
  private storage: MemoryStorage;
  private embeddingService: EmbeddingService;

  constructor(graph: MemoryGraph) {
    this.graph = graph;
    this.storage = (graph as any).storage; // Access storage through graph
    this.embeddingService = new EmbeddingService();
  }

  /**
   * Search for memories using natural language query
   */
  async search(query: SearchQuery): Promise<SearchResult[]> {
    logger.debug(`Searching for: "${query.text}"`);

    try {
      // Generate embedding for the query
      const queryEmbedding = await this.generateQueryEmbedding(query.text);

      // Perform different types of search and combine results
      const textResults = await this.textSearch(query);
      const semanticResults = queryEmbedding ? await this.semanticSearch(queryEmbedding, query) : [];
      const filteredResults = await this.applyFilters(textResults.concat(semanticResults), query.filters);

      // Deduplicate and sort by relevance
      const uniqueResults = this.deduplicateResults(filteredResults);
      const sortedResults = this.sortByRelevance(uniqueResults);

      // Limit results
      const limit = query.limit || 10;
      const finalResults = sortedResults.slice(0, limit);

      // Enhance results with graph context
      const enhancedResults = await this.enhanceWithGraphContext(finalResults);

      logger.debug(`Found ${enhancedResults.length} relevant memories`);
      return enhancedResults;

    } catch (error) {
      logger.error('Error during memory search:', error);
      throw error;
    }
  }

  /**
   * Perform text-based search using SQLite FTS or LIKE queries
   */
  private async textSearch(query: SearchQuery): Promise<SearchResult[]> {
    const nodes = await this.storage.searchNodes(query.text, query.limit || 50);
    
    return nodes.map(node => ({
      node,
      score: this.calculateTextRelevanceScore(node.content, query.text),
      relevantEdges: [],
    }));
  }

  /**
   * Perform semantic search using embeddings
   */
  private async semanticSearch(queryEmbedding: number[], query: SearchQuery): Promise<SearchResult[]> {
    // This is a simplified implementation
    // In a production system, you'd use a vector database or efficient similarity search
    
    const results: SearchResult[] = [];
    const threshold = query.threshold || 0.7;

    // For now, we'll return empty results since we need a proper vector search implementation
    // This would be enhanced with a vector database like Pinecone, Weaviate, or Chroma
    
    logger.debug('Semantic search not fully implemented - using text search fallback');
    return results;
  }

  /**
   * Apply filters to search results
   */
  private async applyFilters(results: SearchResult[], filters?: SearchFilters): Promise<SearchResult[]> {
    if (!filters) return results;

    return results.filter(result => {
      const { node } = result;
      const { metadata } = node;

      // Filter by tags
      if (filters.tags && filters.tags.length > 0) {
        const hasMatchingTag = filters.tags.some(tag => 
          metadata.tags.some(nodeTag => nodeTag.toLowerCase().includes(tag.toLowerCase()))
        );
        if (!hasMatchingTag) return false;
      }

      // Filter by entities
      if (filters.entities && filters.entities.length > 0) {
        const hasMatchingEntity = filters.entities.some(entity =>
          metadata.entities.some(nodeEntity => nodeEntity.toLowerCase().includes(entity.toLowerCase()))
        );
        if (!hasMatchingEntity) return false;
      }

      // Filter by topics
      if (filters.topics && filters.topics.length > 0) {
        const hasMatchingTopic = filters.topics.some(topic =>
          metadata.topics.some(nodeTopic => nodeTopic.toLowerCase().includes(topic.toLowerCase()))
        );
        if (!hasMatchingTopic) return false;
      }

      // Filter by source type
      if (filters.sourceType && filters.sourceType.length > 0) {
        if (!filters.sourceType.includes(metadata.sourceType)) return false;
      }

      // Filter by source
      if (filters.source) {
        if (!metadata.source.toLowerCase().includes(filters.source.toLowerCase())) return false;
      }

      // Filter by date range
      if (filters.dateRange) {
        const nodeDate = metadata.timestamp || node.createdAt;
        
        if (filters.dateRange.start && nodeDate < filters.dateRange.start) return false;
        if (filters.dateRange.end && nodeDate > filters.dateRange.end) return false;
      }

      return true;
    });
  }

  /**
   * Remove duplicate results based on node ID
   */
  private deduplicateResults(results: SearchResult[]): SearchResult[] {
    const seen = new Set<string>();
    return results.filter(result => {
      if (seen.has(result.node.id)) return false;
      seen.add(result.node.id);
      return true;
    });
  }

  /**
   * Sort results by relevance score
   */
  private sortByRelevance(results: SearchResult[]): SearchResult[] {
    return results.sort((a, b) => b.score - a.score);
  }

  /**
   * Enhance search results with graph context (related nodes and edges)
   */
  private async enhanceWithGraphContext(results: SearchResult[]): Promise<SearchResult[]> {
    const enhancedResults: SearchResult[] = [];

    for (const result of results) {
      const relevantEdges = await this.graph.getNodeEdges(result.node.id);
      
      enhancedResults.push({
        ...result,
        relevantEdges,
      });
    }

    return enhancedResults;
  }

  /**
   * Calculate text relevance score using simple keyword matching
   */
  private calculateTextRelevanceScore(content: string, query: string): number {
    const contentLower = content.toLowerCase();
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(word => word.length > 2);

    if (queryWords.length === 0) return 0;

    let score = 0;
    let totalWords = queryWords.length;

    for (const word of queryWords) {
      if (contentLower.includes(word)) {
        // Exact match gets higher score
        if (contentLower.includes(queryLower)) {
          score += 2;
        } else {
          score += 1;
        }
      }
    }

    // Normalize score
    return Math.min(score / totalWords, 1.0);
  }

  /**
   * Generate embedding for search query
   */
  private async generateQueryEmbedding(query: string): Promise<number[] | undefined> {
    try {
      return await this.embeddingService.generateEmbedding(query);
    } catch (error) {
      logger.warn('Failed to generate query embedding:', error);
      return undefined;
    }
  }

  /**
   * Find related memories by expanding from a specific node
   */
  async findRelated(nodeId: string, maxDepth: number = 2, limit: number = 10): Promise<SearchResult[]> {
    try {
      const neighbors = await this.graph.getNeighbors(nodeId, maxDepth);
      
      const results: SearchResult[] = neighbors.slice(0, limit).map(node => ({
        node,
        score: 1.0 / (maxDepth + 1), // Simple distance-based scoring
        relevantEdges: [],
      }));

      return await this.enhanceWithGraphContext(results);
    } catch (error) {
      logger.error('Error finding related memories:', error);
      throw error;
    }
  }

  /**
   * Get memories by specific criteria
   */
  async getMemoriesByTag(tag: string, limit: number = 20): Promise<MemoryNode[]> {
    const query: SearchQuery = {
      text: tag,
      filters: { tags: [tag] },
      limit,
    };

    const results = await this.search(query);
    return results.map(result => result.node);
  }

  async getMemoriesByEntity(entity: string, limit: number = 20): Promise<MemoryNode[]> {
    const query: SearchQuery = {
      text: entity,
      filters: { entities: [entity] },
      limit,
    };

    const results = await this.search(query);
    return results.map(result => result.node);
  }

  async getMemoriesByTopic(topic: string, limit: number = 20): Promise<MemoryNode[]> {
    const query: SearchQuery = {
      text: topic,
      filters: { topics: [topic] },
      limit,
    };

    const results = await this.search(query);
    return results.map(result => result.node);
  }

  async getMemoriesByDateRange(start: Date, end: Date, limit: number = 50): Promise<MemoryNode[]> {
    const query: SearchQuery = {
      text: '',
      filters: { dateRange: { start, end } },
      limit,
    };

    const results = await this.search(query);
    return results.map(result => result.node);
  }
}
