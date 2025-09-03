/**
 * Tag Management System
 * 
 * Manages tags across memories and projects
 */

import { TagInfo, MemoryNode } from '../types/memory.js';
import { MemoryStorage } from '../storage/persistence.js';
import { logger } from '../utils/logger.js';

export class TagManager {
  private storage: MemoryStorage;

  constructor(storage: MemoryStorage) {
    this.storage = storage;
  }

  /**
   * Get all tags with statistics
   */
  async getAllTags(): Promise<TagInfo[]> {
    const memories = await this.getAllMemories();
    const tagMap = new Map<string, TagInfo>();

    for (const memory of memories) {
      const projectName = memory.metadata.projectName || 'default';
      
      for (const tag of memory.metadata.tags) {
        if (!tagMap.has(tag)) {
          tagMap.set(tag, {
            tag,
            count: 0,
            projects: [],
            lastUsed: new Date(0),
          });
        }

        const tagInfo = tagMap.get(tag)!;
        tagInfo.count++;
        
        if (!tagInfo.projects.includes(projectName)) {
          tagInfo.projects.push(projectName);
        }

        const memoryDate = memory.metadata.timestamp || memory.createdAt;
        if (memoryDate > tagInfo.lastUsed) {
          tagInfo.lastUsed = memoryDate;
        }
      }
    }

    return Array.from(tagMap.values()).sort((a, b) => b.count - a.count);
  }

  /**
   * Merge two tags
   */
  async mergeTags(fromTag: string, toTag: string): Promise<number> {
    const memories = await this.getAllMemories();
    let updatedCount = 0;

    for (const memory of memories) {
      if (memory.metadata.tags.includes(fromTag)) {
        const updatedTags = memory.metadata.tags
          .filter(tag => tag !== fromTag)
          .concat(toTag);
        
        // Remove duplicates
        const uniqueTags = [...new Set(updatedTags)];

        const updatedMemory = {
          ...memory,
          metadata: {
            ...memory.metadata,
            tags: uniqueTags,
          },
          updatedAt: new Date(),
        };

        await this.storage.saveNode(updatedMemory);
        updatedCount++;
      }
    }

    logger.info(`Merged tag "${fromTag}" into "${toTag}" in ${updatedCount} memories`);
    return updatedCount;
  }

  /**
   * Rename a tag across all memories
   */
  async renameTag(oldTag: string, newTag: string): Promise<number> {
    const memories = await this.getAllMemories();
    let updatedCount = 0;

    for (const memory of memories) {
      if (memory.metadata.tags.includes(oldTag)) {
        const updatedTags = memory.metadata.tags.map(tag => 
          tag === oldTag ? newTag : tag
        );

        const updatedMemory = {
          ...memory,
          metadata: {
            ...memory.metadata,
            tags: updatedTags,
          },
          updatedAt: new Date(),
        };

        await this.storage.saveNode(updatedMemory);
        updatedCount++;
      }
    }

    logger.info(`Renamed tag "${oldTag}" to "${newTag}" in ${updatedCount} memories`);
    return updatedCount;
  }

  /**
   * Delete a tag from all memories
   */
  async deleteTag(tag: string): Promise<number> {
    const memories = await this.getAllMemories();
    let updatedCount = 0;

    for (const memory of memories) {
      if (memory.metadata.tags.includes(tag)) {
        const updatedTags = memory.metadata.tags.filter(t => t !== tag);

        const updatedMemory = {
          ...memory,
          metadata: {
            ...memory.metadata,
            tags: updatedTags,
          },
          updatedAt: new Date(),
        };

        await this.storage.saveNode(updatedMemory);
        updatedCount++;
      }
    }

    logger.info(`Deleted tag "${tag}" from ${updatedCount} memories`);
    return updatedCount;
  }

  /**
   * Get memories by tag
   */
  async getMemoriesByTag(tag: string, limit?: number): Promise<MemoryNode[]> {
    const memories = await this.getAllMemories();
    const filtered = memories.filter(memory => 
      memory.metadata.tags.includes(tag)
    );

    // Sort by most recent
    filtered.sort((a, b) => {
      const dateA = a.metadata.timestamp || a.createdAt;
      const dateB = b.metadata.timestamp || b.createdAt;
      return dateB.getTime() - dateA.getTime();
    });

    return limit ? filtered.slice(0, limit) : filtered;
  }

  /**
   * Get tag suggestions based on partial input
   */
  async getTagSuggestions(partial: string, limit: number = 10): Promise<string[]> {
    const allTags = await this.getAllTags();
    const lowerPartial = partial.toLowerCase();
    
    return allTags
      .filter(tagInfo => tagInfo.tag.toLowerCase().includes(lowerPartial))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
      .map(tagInfo => tagInfo.tag);
  }

  /**
   * Get related tags (tags that often appear together)
   */
  async getRelatedTags(tag: string, limit: number = 10): Promise<Array<{ tag: string; cooccurrence: number }>> {
    const memories = await this.getMemoriesByTag(tag);
    const cooccurrenceMap = new Map<string, number>();

    for (const memory of memories) {
      for (const otherTag of memory.metadata.tags) {
        if (otherTag !== tag) {
          cooccurrenceMap.set(otherTag, (cooccurrenceMap.get(otherTag) || 0) + 1);
        }
      }
    }

    return Array.from(cooccurrenceMap.entries())
      .map(([tag, cooccurrence]) => ({ tag, cooccurrence }))
      .sort((a, b) => b.cooccurrence - a.cooccurrence)
      .slice(0, limit);
  }

  /**
   * Clean up unused tags (tags with no memories)
   */
  async cleanupUnusedTags(): Promise<string[]> {
    const allTags = await this.getAllTags();
    return allTags
      .filter(tagInfo => tagInfo.count === 0)
      .map(tagInfo => tagInfo.tag);
  }

  /**
   * Get all memories (helper method)
   */
  private async getAllMemories(): Promise<MemoryNode[]> {
    // This is a simplified approach - in a real implementation,
    // you might want to add a method to storage to get all nodes efficiently
    return await this.storage.searchNodes('', 10000); // Large limit to get all
  }
}
