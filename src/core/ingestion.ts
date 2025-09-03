/**
 * Memory Ingestion System
 * 
 * Handles the ingestion pipeline: text fragmentation, entity extraction,
 * topic identification, embedding generation, and graph insertion.
 */

import { MemoryGraph } from './graph.js';
import { MemoryFragment, MemoryMetadata, IngestionResult, RelationshipType } from '../types/memory.js';
import { EmbeddingService } from './embeddings.js';
import { logger } from '../utils/logger.js';

export class MemoryIngestion {
  private graph: MemoryGraph;
  private embeddingService: EmbeddingService;
  private maxChunkSize: number;
  private overlapSize: number;

  constructor(graph: MemoryGraph, maxChunkSize: number = 500, overlapSize: number = 50) {
    this.graph = graph;
    this.maxChunkSize = maxChunkSize;
    this.overlapSize = overlapSize;
    this.embeddingService = new EmbeddingService();

    logger.info(`Ingestion initialized with ${this.embeddingService.getProviderName()}`);
  }

  /**
   * Ingest text content into the memory graph
   */
  async ingestText(
    content: string,
    source: string,
    sourceType: MemoryMetadata['sourceType'] = 'manual',
    additionalMetadata: Partial<MemoryMetadata> = {}
  ): Promise<IngestionResult> {
    const startTime = Date.now();
    
    try {
      // Fragment the text into semantic chunks
      const fragments = this.fragmentText(content);
      logger.debug(`Created ${fragments.length} fragments from input text`);

      // Extract entities and topics from the full content
      const entities = await this.extractEntities(content);
      const topics = await this.extractTopics(content);

      let fragmentsCreated = 0;
      let edgesCreated = 0;
      let previousNodeId: string | null = null;

      for (let i = 0; i < fragments.length; i++) {
        const fragment = fragments[i];
        if (!fragment) continue;

        // Create metadata for this fragment
        const metadata: MemoryMetadata = {
          source,
          sourceType,
          tags: additionalMetadata.tags || [],
          entities,
          topics,
          timestamp: additionalMetadata.timestamp || new Date(),
          chunkIndex: i,
          totalChunks: fragments.length,
          language: additionalMetadata.language || 'en',
          confidence: additionalMetadata.confidence || 1.0,
          ...additionalMetadata,
        };

        // Generate embedding for the fragment
        const embedding = await this.generateEmbedding(fragment.text);

        // Create the memory node
        const node = await this.graph.createNode(fragment.text, metadata, embedding);
        fragmentsCreated++;

        // Create temporal relationship with previous fragment
        if (previousNodeId) {
          await this.graph.createEdge(
            previousNodeId,
            node.id,
            'temporal_next',
            1.0,
            { confidence: 1.0, source: 'temporal' }
          );
          edgesCreated++;
        }

        // Create semantic relationships with existing nodes
        const semanticEdges = await this.createSemanticRelationships(node.id, embedding);
        edgesCreated += semanticEdges;

        previousNodeId = node.id;
      }

      const processingTime = Date.now() - startTime;
      
      const result: IngestionResult = {
        nodeId: previousNodeId || '',
        fragmentsCreated,
        edgesCreated,
        processingTime,
        metadata: {
          source,
          sourceType,
          tags: additionalMetadata.tags || [],
          entities,
          topics,
          timestamp: additionalMetadata.timestamp || new Date(),
          totalChunks: fragments.length,
          language: additionalMetadata.language || 'en',
          confidence: additionalMetadata.confidence || 1.0,
        },
      };

      logger.info(`Ingestion complete: ${fragmentsCreated} nodes, ${edgesCreated} edges in ${processingTime}ms`);
      return result;

    } catch (error) {
      logger.error('Error during text ingestion:', error);
      throw error;
    }
  }

  /**
   * Fragment text into semantic chunks
   */
  private fragmentText(content: string): MemoryFragment[] {
    const fragments: MemoryFragment[] = [];
    const sentences = this.splitIntoSentences(content);
    
    let currentChunk = '';
    let currentTokens = 0;
    let startIndex = 0;

    for (const sentence of sentences) {
      const sentenceTokens = this.estimateTokens(sentence);
      
      // If adding this sentence would exceed the chunk size, finalize current chunk
      if (currentTokens + sentenceTokens > this.maxChunkSize && currentChunk.length > 0) {
        fragments.push({
          text: currentChunk.trim(),
          startIndex,
          endIndex: startIndex + currentChunk.length,
          tokens: currentTokens,
          metadata: {},
        });

        // Start new chunk with overlap
        const overlapText = this.getOverlapText(currentChunk, this.overlapSize);
        currentChunk = overlapText + sentence;
        currentTokens = this.estimateTokens(currentChunk);
        startIndex = startIndex + currentChunk.length - overlapText.length;
      } else {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
        currentTokens += sentenceTokens;
      }
    }

    // Add the final chunk if it has content
    if (currentChunk.trim().length > 0) {
      fragments.push({
        text: currentChunk.trim(),
        startIndex,
        endIndex: startIndex + currentChunk.length,
        tokens: currentTokens,
        metadata: {},
      });
    }

    return fragments;
  }

  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting - could be enhanced with more sophisticated NLP
    return text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  private estimateTokens(text: string): number {
    // Rough estimation: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  private getOverlapText(text: string, overlapTokens: number): string {
    const words = text.split(' ');
    const overlapWords = Math.min(overlapTokens, words.length);
    return words.slice(-overlapWords).join(' ');
  }

  /**
   * Extract entities from text (simplified implementation)
   */
  private async extractEntities(text: string): Promise<string[]> {
    // Simple regex-based entity extraction
    // In a production system, you'd use a proper NER model
    const entities: string[] = [];
    
    // Extract capitalized words (potential proper nouns)
    const capitalizedWords = text.match(/\b[A-Z][a-z]+\b/g) || [];
    entities.push(...capitalizedWords);

    // Extract email addresses
    const emails = text.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g) || [];
    entities.push(...emails);

    // Extract URLs
    const urls = text.match(/https?:\/\/[^\s]+/g) || [];
    entities.push(...urls);

    // Remove duplicates and return
    return [...new Set(entities)];
  }

  /**
   * Extract topics from text (simplified implementation)
   */
  private async extractTopics(text: string): Promise<string[]> {
    // Simple keyword-based topic extraction
    // In a production system, you'd use topic modeling or LLM-based extraction
    const commonTopics = [
      'technology', 'business', 'science', 'health', 'education',
      'finance', 'politics', 'sports', 'entertainment', 'travel',
      'food', 'art', 'music', 'programming', 'ai', 'machine learning'
    ];

    const topics: string[] = [];
    const lowerText = text.toLowerCase();

    for (const topic of commonTopics) {
      if (lowerText.includes(topic)) {
        topics.push(topic);
      }
    }

    return topics;
  }

  /**
   * Generate embedding for text using the configured embedding service
   */
  private async generateEmbedding(text: string): Promise<number[] | undefined> {
    try {
      return await this.embeddingService.generateEmbedding(text);
    } catch (error) {
      logger.warn('Failed to generate embedding:', error);
      return undefined;
    }
  }

  /**
   * Create semantic relationships with existing nodes based on similarity
   */
  private async createSemanticRelationships(nodeId: string, embedding?: number[]): Promise<number> {
    if (!embedding) {
      return 0;
    }

    // This is a simplified implementation
    // In a production system, you'd use vector similarity search
    let edgesCreated = 0;

    try {
      // For now, we'll skip the complex similarity calculation
      // and just create relationships based on shared entities/topics
      // This would be enhanced with proper vector similarity search
      
      logger.debug(`Created ${edgesCreated} semantic relationships for node ${nodeId}`);
      return edgesCreated;
    } catch (error) {
      logger.warn('Error creating semantic relationships:', error);
      return 0;
    }
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    return this.embeddingService.calculateSimilarity(a, b);
  }
}
