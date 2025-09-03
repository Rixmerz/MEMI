/**
 * Project Management System
 * 
 * Manages projects/contexts for organizing memories
 */

import { v4 as uuidv4 } from 'uuid';
import { Project, ProjectStats, MemoryNode } from '../types/memory.js';
import { MemoryStorage } from '../storage/persistence.js';
import { logger } from '../utils/logger.js';

export class ProjectManager {
  private storage: MemoryStorage;
  private currentProject: string | null = null;

  constructor(storage: MemoryStorage) {
    this.storage = storage;
  }

  /**
   * Create a new project
   */
  async createProject(
    name: string,
    description: string = '',
    tags: string[] = [],
    metadata: Record<string, any> = {}
  ): Promise<Project> {
    // Check if project with same name exists
    const existing = await this.getProjectByName(name);
    if (existing) {
      throw new Error(`Project with name "${name}" already exists`);
    }

    const project: Project = {
      id: uuidv4(),
      name,
      description,
      tags,
      metadata,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.storage.saveProject(project);
    logger.info(`Created project: ${name} (${project.id})`);
    
    return project;
  }

  /**
   * Get all projects
   */
  async listProjects(): Promise<Project[]> {
    return await this.storage.getAllProjects();
  }

  /**
   * Get project by ID
   */
  async getProject(projectId: string): Promise<Project | null> {
    return await this.storage.getProject(projectId);
  }

  /**
   * Get project by name
   */
  async getProjectByName(name: string): Promise<Project | null> {
    const projects = await this.listProjects();
    return projects.find(p => p.name === name) || null;
  }

  /**
   * Update project
   */
  async updateProject(
    projectId: string,
    updates: Partial<Pick<Project, 'name' | 'description' | 'tags' | 'metadata'>>
  ): Promise<Project | null> {
    const existing = await this.getProject(projectId);
    if (!existing) {
      return null;
    }

    const updated: Project = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };

    await this.storage.saveProject(updated);
    logger.info(`Updated project: ${updated.name}`);
    
    return updated;
  }

  /**
   * Delete project
   */
  async deleteProject(projectId: string): Promise<boolean> {
    const project = await this.getProject(projectId);
    if (!project) {
      return false;
    }

    // Get all memories in this project
    const memories = await this.storage.getMemoriesByProject(projectId);
    
    // Remove project reference from memories
    for (const memory of memories) {
      const updatedMetadata = { ...memory.metadata };
      delete updatedMetadata.projectId;
      delete updatedMetadata.projectName;
      
      const updatedMemory = {
        ...memory,
        metadata: updatedMetadata,
        updatedAt: new Date(),
      };
      
      await this.storage.saveNode(updatedMemory);
    }

    await this.storage.deleteProject(projectId);
    
    // Clear current project if it was deleted
    if (this.currentProject === projectId) {
      this.currentProject = null;
    }
    
    logger.info(`Deleted project: ${project.name} (${memories.length} memories unlinked)`);
    return true;
  }

  /**
   * Set current active project
   */
  setCurrentProject(projectId: string | null): void {
    this.currentProject = projectId;
    logger.debug(`Switched to project: ${projectId}`);
  }

  /**
   * Get current active project
   */
  getCurrentProject(): string | null {
    return this.currentProject;
  }

  /**
   * Get project statistics
   */
  async getProjectStats(projectId: string): Promise<ProjectStats | null> {
    const project = await this.getProject(projectId);
    if (!project) {
      return null;
    }

    const memories = await this.storage.getMemoriesByProject(projectId);
    
    // Calculate statistics
    const totalMemories = memories.length;
    const totalConnections = 0; // TODO: Calculate actual connections
    
    // Count tags
    const tagCounts = new Map<string, number>();
    let earliest = new Date();
    let latest = new Date(0);
    
    for (const memory of memories) {
      // Count tags
      for (const tag of memory.metadata.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
      
      // Track date range
      const memoryDate = memory.metadata.timestamp || memory.createdAt;
      if (memoryDate < earliest) earliest = memoryDate;
      if (memoryDate > latest) latest = memoryDate;
    }
    
    const topTags = Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalMemories,
      totalConnections,
      topTags,
      dateRange: {
        earliest: totalMemories > 0 ? earliest : new Date(),
        latest: totalMemories > 0 ? latest : new Date(),
      },
    };
  }

  /**
   * Add memory to project
   */
  async addMemoryToProject(nodeId: string, projectId: string): Promise<boolean> {
    const project = await this.getProject(projectId);
    if (!project) {
      return false;
    }

    const memory = await this.storage.getNode(nodeId);
    if (!memory) {
      return false;
    }

    const updatedMetadata = {
      ...memory.metadata,
      projectId,
      projectName: project.name,
    };

    const updatedMemory = {
      ...memory,
      metadata: updatedMetadata,
      updatedAt: new Date(),
    };

    await this.storage.saveNode(updatedMemory);
    logger.debug(`Added memory ${nodeId} to project ${project.name}`);
    
    return true;
  }

  /**
   * Remove memory from project
   */
  async removeMemoryFromProject(nodeId: string): Promise<boolean> {
    const memory = await this.storage.getNode(nodeId);
    if (!memory) {
      return false;
    }

    const updatedMetadata = { ...memory.metadata };
    delete updatedMetadata.projectId;
    delete updatedMetadata.projectName;

    const updatedMemory = {
      ...memory,
      metadata: updatedMetadata,
      updatedAt: new Date(),
    };

    await this.storage.saveNode(updatedMemory);
    logger.debug(`Removed memory ${nodeId} from project`);
    
    return true;
  }

  /**
   * Get memories for a project
   */
  async getProjectMemories(projectId: string, limit?: number): Promise<MemoryNode[]> {
    return await this.storage.getMemoriesByProject(projectId, limit);
  }
}
