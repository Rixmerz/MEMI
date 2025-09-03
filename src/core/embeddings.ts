/**
 * Embedding Generation Service
 * 
 * Provides multiple embedding options including free alternatives to OpenAI
 */

import OpenAI from 'openai';
import { logger } from '../utils/logger.js';

export interface EmbeddingProvider {
  generateEmbedding(text: string): Promise<number[] | undefined>;
  getDimensions(): number;
  getName(): string;
}

/**
 * OpenAI Embedding Provider (requires API key)
 */
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  private openai: OpenAI;

  constructor(apiKey: string) {
    this.openai = new OpenAI({ apiKey });
  }

  async generateEmbedding(text: string): Promise<number[] | undefined> {
    try {
      const response = await this.openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
      });
      return response.data[0]?.embedding;
    } catch (error) {
      logger.warn('OpenAI embedding generation failed:', error);
      return undefined;
    }
  }

  getDimensions(): number {
    return 1536; // text-embedding-3-small dimensions
  }

  getName(): string {
    return 'OpenAI text-embedding-3-small';
  }
}

/**
 * Simple Hash-based Embedding Provider (completely free)
 * Creates pseudo-embeddings using text hashing and word frequency
 */
export class HashEmbeddingProvider implements EmbeddingProvider {
  private dimensions: number;

  constructor(dimensions: number = 384) {
    this.dimensions = dimensions;
  }

  async generateEmbedding(text: string): Promise<number[] | undefined> {
    try {
      return this.createHashEmbedding(text);
    } catch (error) {
      logger.warn('Hash embedding generation failed:', error);
      return undefined;
    }
  }

  private createHashEmbedding(text: string): number[] {
    const embedding = new Array(this.dimensions).fill(0);
    const words = this.preprocessText(text);
    
    // Create embedding based on word hashes and positions
    words.forEach((word, index) => {
      const hash = this.simpleHash(word);
      const position = hash % this.dimensions;
      
      // Add word frequency and position information
      embedding[position] += 1 / (index + 1); // Position weight
      
      // Add character-based features
      for (let i = 0; i < word.length && i < 5; i++) {
        const charPos = (hash + word.charCodeAt(i)) % this.dimensions;
        embedding[charPos] += 0.1;
      }
    });

    // Normalize the embedding
    return this.normalizeVector(embedding);
  }

  private preprocessText(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 100); // Limit to first 100 words
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  private normalizeVector(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return magnitude > 0 ? vector.map(val => val / magnitude) : vector;
  }

  getDimensions(): number {
    return this.dimensions;
  }

  getName(): string {
    return 'Hash-based Embedding (Free)';
  }
}

/**
 * TF-IDF Based Embedding Provider (free, more sophisticated)
 */
export class TFIDFEmbeddingProvider implements EmbeddingProvider {
  private dimensions: number;
  private vocabulary: Map<string, number> = new Map();
  private documentFrequency: Map<string, number> = new Map();
  private totalDocuments: number = 0;

  constructor(dimensions: number = 512) {
    this.dimensions = dimensions;
  }

  async generateEmbedding(text: string): Promise<number[] | undefined> {
    try {
      const words = this.preprocessText(text);
      this.updateVocabulary(words);
      return this.createTFIDFEmbedding(words);
    } catch (error) {
      logger.warn('TF-IDF embedding generation failed:', error);
      return undefined;
    }
  }

  private preprocessText(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2);
  }

  private updateVocabulary(words: string[]): void {
    const uniqueWords = new Set(words);
    
    uniqueWords.forEach(word => {
      if (!this.vocabulary.has(word)) {
        this.vocabulary.set(word, this.vocabulary.size);
      }
      
      const currentDF = this.documentFrequency.get(word) || 0;
      this.documentFrequency.set(word, currentDF + 1);
    });
    
    this.totalDocuments++;
  }

  private createTFIDFEmbedding(words: string[]): number[] {
    const embedding = new Array(this.dimensions).fill(0);
    const termFrequency = new Map<string, number>();
    
    // Calculate term frequency
    words.forEach(word => {
      termFrequency.set(word, (termFrequency.get(word) || 0) + 1);
    });

    // Create TF-IDF vector
    termFrequency.forEach((tf, word) => {
      const vocabIndex = this.vocabulary.get(word);
      if (vocabIndex !== undefined) {
        const df = this.documentFrequency.get(word) || 1;
        const idf = Math.log(this.totalDocuments / df);
        const tfidf = tf * idf;
        
        // Map to embedding dimensions using hash
        const position = this.simpleHash(word) % this.dimensions;
        embedding[position] += tfidf;
        
        // Add neighboring positions for better distribution
        embedding[(position + 1) % this.dimensions] += tfidf * 0.5;
        embedding[(position - 1 + this.dimensions) % this.dimensions] += tfidf * 0.5;
      }
    });

    return this.normalizeVector(embedding);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  private normalizeVector(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return magnitude > 0 ? vector.map(val => val / magnitude) : vector;
  }

  getDimensions(): number {
    return this.dimensions;
  }

  getName(): string {
    return 'TF-IDF Embedding (Free)';
  }
}

/**
 * Embedding Service Factory
 */
export class EmbeddingService {
  private provider: EmbeddingProvider;

  constructor() {
    this.provider = this.createProvider();
    logger.info(`Using embedding provider: ${this.provider.getName()}`);
  }

  private createProvider(): EmbeddingProvider {
    const openaiKey = process.env.OPENAI_API_KEY;
    const preferredProvider = process.env.MEMI_EMBEDDING_PROVIDER || 'auto';

    switch (preferredProvider.toLowerCase()) {
      case 'openai':
        if (openaiKey) {
          return new OpenAIEmbeddingProvider(openaiKey);
        }
        logger.warn('OpenAI API key not found, falling back to free provider');
        return new TFIDFEmbeddingProvider();

      case 'hash':
        return new HashEmbeddingProvider();

      case 'tfidf':
        return new TFIDFEmbeddingProvider();

      case 'auto':
      default:
        if (openaiKey) {
          return new OpenAIEmbeddingProvider(openaiKey);
        }
        return new TFIDFEmbeddingProvider();
    }
  }

  async generateEmbedding(text: string): Promise<number[] | undefined> {
    return await this.provider.generateEmbedding(text);
  }

  getDimensions(): number {
    return this.provider.getDimensions();
  }

  getProviderName(): string {
    return this.provider.getName();
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  calculateSimilarity(embedding1: number[], embedding2: number[]): number {
    if (embedding1.length !== embedding2.length) {
      return 0;
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      const val1 = embedding1[i] || 0;
      const val2 = embedding2[i] || 0;
      
      dotProduct += val1 * val2;
      norm1 += val1 * val1;
      norm2 += val2 * val2;
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
    return magnitude > 0 ? dotProduct / magnitude : 0;
  }
}
