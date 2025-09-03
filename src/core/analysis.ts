/**
 * Memory Analysis System
 * 
 * Provides analytics and insights about memories
 */

import { MemoryAnalysis, TimelineEntry, SimilarMemory, MemoryNode } from '../types/memory.js';
import { MemoryStorage } from '../storage/persistence.js';
import { EmbeddingService } from './embeddings.js';
import { logger } from '../utils/logger.js';

export class MemoryAnalyzer {
  private storage: MemoryStorage;
  private embeddingService: EmbeddingService;

  constructor(storage: MemoryStorage) {
    this.storage = storage;
    this.embeddingService = new EmbeddingService();
  }

  /**
   * Analyze memories with various filters
   */
  async analyzeMemories(filters: {
    projectId?: string;
    dateRange?: { start: Date; end: Date };
    tags?: string[];
  } = {}): Promise<MemoryAnalysis> {
    const memories = await this.getFilteredMemories(filters);
    
    if (memories.length === 0) {
      return this.getEmptyAnalysis();
    }

    // Time distribution analysis
    const timeDistribution = this.analyzeTimeDistribution(memories);
    
    // Tag analysis
    const tagCounts = new Map<string, number>();
    const entityCounts = new Map<string, number>();
    const topicCounts = new Map<string, number>();
    let totalContentLength = 0;

    for (const memory of memories) {
      // Count tags
      for (const tag of memory.metadata.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
      
      // Count entities
      for (const entity of memory.metadata.entities) {
        entityCounts.set(entity, (entityCounts.get(entity) || 0) + 1);
      }
      
      // Count topics
      for (const topic of memory.metadata.topics) {
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }
      
      totalContentLength += memory.content.length;
    }

    // Convert to sorted arrays
    const topTags = this.mapToSortedArray(tagCounts, 10, 'tag');
    const topEntities = this.mapToSortedArray(entityCounts, 10, 'entity');
    const topTopics = this.mapToSortedArray(topicCounts, 10, 'topic');

    // Calculate connection density (simplified)
    const connectionDensity = await this.calculateConnectionDensity(memories);
    
    const averageContentLength = totalContentLength / memories.length;

    return {
      totalMemories: memories.length,
      timeDistribution,
      topTags,
      topEntities,
      topTopics,
      connectionDensity,
      averageContentLength,
    };
  }

  /**
   * Generate timeline of memories
   */
  async generateTimeline(
    projectId?: string,
    groupBy: 'day' | 'week' | 'month' = 'day'
  ): Promise<TimelineEntry[]> {
    const memories = projectId 
      ? await this.storage.getMemoriesByProject(projectId)
      : await this.getAllMemories();

    const timelineMap = new Map<string, MemoryNode[]>();

    for (const memory of memories) {
      const date = memory.metadata.timestamp || memory.createdAt;
      // Ensure date is a Date object
      const dateObj = date instanceof Date ? date : new Date(date);
      const key = this.getTimeKey(dateObj, groupBy);

      if (!timelineMap.has(key)) {
        timelineMap.set(key, []);
      }
      timelineMap.get(key)!.push(memory);
    }

    const timeline: TimelineEntry[] = [];
    for (const [key, memories] of timelineMap.entries()) {
      timeline.push({
        date: this.parseTimeKey(key, groupBy),
        memories,
        count: memories.length,
      });
    }

    // Sort by date
    timeline.sort((a, b) => a.date.getTime() - b.date.getTime());
    
    return timeline;
  }

  /**
   * Find similar memories to a given memory
   */
  async findSimilarMemories(
    nodeId: string,
    threshold: number = 0.7,
    limit: number = 10
  ): Promise<SimilarMemory[]> {
    const targetMemory = await this.storage.getNode(nodeId);
    if (!targetMemory || !targetMemory.embedding) {
      return [];
    }

    const allMemories = await this.getAllMemories();
    const similarities: SimilarMemory[] = [];

    for (const memory of allMemories) {
      if (memory.id === nodeId || !memory.embedding) {
        continue;
      }

      const similarity = this.embeddingService.calculateSimilarity(
        targetMemory.embedding,
        memory.embedding
      );

      if (similarity >= threshold) {
        const sharedTags = this.findSharedItems(
          targetMemory.metadata.tags,
          memory.metadata.tags
        );
        
        const sharedEntities = this.findSharedItems(
          targetMemory.metadata.entities,
          memory.metadata.entities
        );

        similarities.push({
          node: memory,
          similarity,
          sharedTags,
          sharedEntities,
        });
      }
    }

    // Sort by similarity and limit
    similarities.sort((a, b) => b.similarity - a.similarity);
    return similarities.slice(0, limit);
  }

  /**
   * Analyze memory clusters
   */
  async analyzeMemoryClusters(threshold: number = 0.8): Promise<MemoryNode[][]> {
    const memories = await this.getAllMemories();
    const clusters: MemoryNode[][] = [];
    const processed = new Set<string>();

    for (const memory of memories) {
      if (processed.has(memory.id) || !memory.embedding) {
        continue;
      }

      const cluster = [memory];
      processed.add(memory.id);

      // Find similar memories for this cluster
      for (const otherMemory of memories) {
        if (processed.has(otherMemory.id) || !otherMemory.embedding) {
          continue;
        }

        const similarity = this.embeddingService.calculateSimilarity(
          memory.embedding,
          otherMemory.embedding
        );

        if (similarity >= threshold) {
          cluster.push(otherMemory);
          processed.add(otherMemory.id);
        }
      }

      if (cluster.length > 1) {
        clusters.push(cluster);
      }
    }

    return clusters;
  }

  // Helper methods
  private async getFilteredMemories(filters: {
    projectId?: string;
    dateRange?: { start: Date; end: Date };
    tags?: string[];
  }): Promise<MemoryNode[]> {
    let memories: MemoryNode[];

    if (filters.projectId) {
      memories = await this.storage.getMemoriesByProject(filters.projectId);
    } else {
      memories = await this.getAllMemories();
    }

    // Apply date range filter
    if (filters.dateRange) {
      memories = memories.filter(memory => {
        const date = memory.metadata.timestamp || memory.createdAt;
        return date >= filters.dateRange!.start && date <= filters.dateRange!.end;
      });
    }

    // Apply tag filter
    if (filters.tags && filters.tags.length > 0) {
      memories = memories.filter(memory =>
        filters.tags!.some(tag => memory.metadata.tags.includes(tag))
      );
    }

    return memories;
  }

  private getEmptyAnalysis(): MemoryAnalysis {
    return {
      totalMemories: 0,
      timeDistribution: [],
      topTags: [],
      topEntities: [],
      topTopics: [],
      connectionDensity: 0,
      averageContentLength: 0,
    };
  }

  private analyzeTimeDistribution(memories: MemoryNode[]): Array<{ period: string; count: number }> {
    const distribution = new Map<string, number>();

    for (const memory of memories) {
      const date = memory.metadata.timestamp || memory.createdAt;
      // Ensure date is a Date object
      const dateObj = date instanceof Date ? date : new Date(date);
      const period = dateObj.toISOString().split('T')[0]!; // YYYY-MM-DD
      distribution.set(period, (distribution.get(period) || 0) + 1);
    }

    return Array.from(distribution.entries())
      .map(([period, count]) => ({ period, count }))
      .sort((a, b) => a.period.localeCompare(b.period));
  }

  private mapToSortedArray(
    map: Map<string, number>,
    limit: number,
    keyName: 'tag' | 'entity' | 'topic'
  ): Array<{ [K in typeof keyName]: string } & { count: number }> {
    return Array.from(map.entries())
      .map(([key, count]) => ({ [keyName]: key, count } as any))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  private async calculateConnectionDensity(memories: MemoryNode[]): Promise<number> {
    // Simplified calculation - in a real implementation, you'd count actual edges
    const nodeIds = new Set(memories.map(m => m.id));
    let totalConnections = 0;

    for (const nodeId of nodeIds) {
      const edges = await this.storage.getNodeEdges(nodeId);
      totalConnections += edges.filter(edge => 
        nodeIds.has(edge.fromNodeId) && nodeIds.has(edge.toNodeId)
      ).length;
    }

    const maxPossibleConnections = memories.length * (memories.length - 1);
    return maxPossibleConnections > 0 ? totalConnections / maxPossibleConnections : 0;
  }

  private getTimeKey(date: Date | string, groupBy: 'day' | 'week' | 'month'): string {
    // Ensure date is a Date object
    const dateObj = date instanceof Date ? date : new Date(date);

    switch (groupBy) {
      case 'day':
        return dateObj.toISOString().split('T')[0]!;
      case 'week':
        const weekStart = new Date(dateObj);
        weekStart.setDate(dateObj.getDate() - dateObj.getDay());
        return weekStart.toISOString().split('T')[0]!;
      case 'month':
        return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
      default:
        return dateObj.toISOString().split('T')[0]!;
    }
  }

  private parseTimeKey(key: string, groupBy: 'day' | 'week' | 'month'): Date {
    return new Date(key);
  }

  private findSharedItems(array1: string[], array2: string[]): string[] {
    return array1.filter(item => array2.includes(item));
  }

  private async getAllMemories(): Promise<MemoryNode[]> {
    return await this.storage.searchNodes('', 10000); // Large limit to get all
  }
}
