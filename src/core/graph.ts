/**
 * Core Memory Graph Implementation
 * 
 * Manages the graph structure of memory nodes and their relationships.
 * Provides CRUD operations for nodes and edges with persistence.
 */

import { v4 as uuidv4 } from 'uuid';
import { MemoryNode, MemoryEdge, MemoryMetadata, RelationshipType, EdgeMetadata, GraphStats } from '../types/memory.js';
import { MemoryStorage } from '../storage/persistence.js';
import { logger } from '../utils/logger.js';

export class MemoryGraph {
  private storage: MemoryStorage;

  constructor(storage: MemoryStorage) {
    this.storage = storage;
  }

  /**
   * Create a new memory node
   */
  async createNode(
    content: string,
    metadata: MemoryMetadata,
    embedding?: number[]
  ): Promise<MemoryNode> {
    const node: MemoryNode = {
      id: uuidv4(),
      content,
      metadata,
      embedding,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.storage.saveNode(node);
    logger.debug(`Created memory node: ${node.id}`);
    
    return node;
  }

  /**
   * Get a memory node by ID
   */
  async getNode(nodeId: string): Promise<MemoryNode | null> {
    return await this.storage.getNode(nodeId);
  }

  /**
   * Update an existing memory node
   */
  async updateNode(
    nodeId: string,
    updates: Partial<Pick<MemoryNode, 'content' | 'metadata' | 'embedding'>>
  ): Promise<MemoryNode | null> {
    const existingNode = await this.storage.getNode(nodeId);
    if (!existingNode) {
      logger.warn(`Attempted to update non-existent node: ${nodeId}`);
      return null;
    }

    const updatedNode: MemoryNode = {
      ...existingNode,
      ...updates,
      updatedAt: new Date(),
    };

    await this.storage.saveNode(updatedNode);
    logger.debug(`Updated memory node: ${nodeId}`);
    
    return updatedNode;
  }

  /**
   * Delete a memory node and all its edges
   */
  async deleteNode(nodeId: string): Promise<boolean> {
    const node = await this.storage.getNode(nodeId);
    if (!node) {
      logger.warn(`Attempted to delete non-existent node: ${nodeId}`);
      return false;
    }

    // Delete all edges connected to this node
    const edges = await this.getNodeEdges(nodeId);
    for (const edge of edges) {
      await this.storage.deleteEdge(edge.id);
    }

    // Delete the node itself
    await this.storage.deleteNode(nodeId);
    logger.debug(`Deleted memory node and ${edges.length} edges: ${nodeId}`);
    
    return true;
  }

  /**
   * Create a relationship edge between two nodes
   */
  async createEdge(
    fromNodeId: string,
    toNodeId: string,
    relationshipType: RelationshipType,
    weight: number = 1.0,
    metadata?: EdgeMetadata
  ): Promise<MemoryEdge | null> {
    // Verify both nodes exist
    const fromNode = await this.storage.getNode(fromNodeId);
    const toNode = await this.storage.getNode(toNodeId);
    
    if (!fromNode || !toNode) {
      logger.warn(`Cannot create edge: missing node(s) ${fromNodeId} -> ${toNodeId}`);
      return null;
    }

    // Check if edge already exists
    const existingEdge = await this.storage.getEdge(fromNodeId, toNodeId, relationshipType);
    if (existingEdge) {
      logger.debug(`Edge already exists: ${fromNodeId} -> ${toNodeId} (${relationshipType})`);
      return existingEdge;
    }

    const edge: MemoryEdge = {
      id: uuidv4(),
      fromNodeId,
      toNodeId,
      relationshipType,
      weight: Math.max(0, Math.min(1, weight)), // Clamp between 0 and 1
      metadata,
      createdAt: new Date(),
    };

    await this.storage.saveEdge(edge);
    logger.debug(`Created edge: ${fromNodeId} -> ${toNodeId} (${relationshipType})`);
    
    return edge;
  }

  /**
   * Get all edges for a specific node
   */
  async getNodeEdges(nodeId: string): Promise<MemoryEdge[]> {
    return await this.storage.getNodeEdges(nodeId);
  }

  /**
   * Get edges of a specific type from a node
   */
  async getEdgesByType(nodeId: string, relationshipType: RelationshipType): Promise<MemoryEdge[]> {
    const allEdges = await this.getNodeEdges(nodeId);
    return allEdges.filter(edge => edge.relationshipType === relationshipType);
  }

  /**
   * Get neighboring nodes (connected by any edge)
   */
  async getNeighbors(nodeId: string, maxDepth: number = 1): Promise<MemoryNode[]> {
    const visited = new Set<string>();
    const neighbors: MemoryNode[] = [];
    
    await this.traverseNeighbors(nodeId, maxDepth, visited, neighbors);
    
    return neighbors;
  }

  private async traverseNeighbors(
    nodeId: string,
    depth: number,
    visited: Set<string>,
    neighbors: MemoryNode[]
  ): Promise<void> {
    if (depth <= 0 || visited.has(nodeId)) {
      return;
    }

    visited.add(nodeId);
    const edges = await this.getNodeEdges(nodeId);
    
    for (const edge of edges) {
      const neighborId = edge.fromNodeId === nodeId ? edge.toNodeId : edge.fromNodeId;
      
      if (!visited.has(neighborId)) {
        const neighbor = await this.storage.getNode(neighborId);
        if (neighbor) {
          neighbors.push(neighbor);
          if (depth > 1) {
            await this.traverseNeighbors(neighborId, depth - 1, visited, neighbors);
          }
        }
      }
    }
  }

  /**
   * Find shortest path between two nodes
   */
  async findPath(fromNodeId: string, toNodeId: string): Promise<MemoryNode[]> {
    const queue: Array<{ nodeId: string; path: string[] }> = [{ nodeId: fromNodeId, path: [fromNodeId] }];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const { nodeId, path } = queue.shift()!;
      
      if (nodeId === toNodeId) {
        const nodes: MemoryNode[] = [];
        for (const id of path) {
          const node = await this.storage.getNode(id);
          if (node) nodes.push(node);
        }
        return nodes;
      }

      if (visited.has(nodeId)) continue;
      visited.add(nodeId);

      const edges = await this.getNodeEdges(nodeId);
      for (const edge of edges) {
        const nextNodeId = edge.fromNodeId === nodeId ? edge.toNodeId : edge.fromNodeId;
        if (!visited.has(nextNodeId)) {
          queue.push({ nodeId: nextNodeId, path: [...path, nextNodeId] });
        }
      }
    }

    return []; // No path found
  }

  /**
   * Get graph statistics
   */
  async getStats(): Promise<GraphStats> {
    return await this.storage.getGraphStats();
  }

  /**
   * Export a subgraph based on node IDs
   */
  async exportSubgraph(nodeIds: string[]): Promise<{ nodes: MemoryNode[]; edges: MemoryEdge[] }> {
    const nodes: MemoryNode[] = [];
    const edges: MemoryEdge[] = [];
    const nodeIdSet = new Set(nodeIds);

    // Get all specified nodes
    for (const nodeId of nodeIds) {
      const node = await this.storage.getNode(nodeId);
      if (node) {
        nodes.push(node);
      }
    }

    // Get all edges between the specified nodes
    for (const nodeId of nodeIds) {
      const nodeEdges = await this.getNodeEdges(nodeId);
      for (const edge of nodeEdges) {
        // Only include edges where both nodes are in our set
        if (nodeIdSet.has(edge.fromNodeId) && nodeIdSet.has(edge.toNodeId)) {
          // Avoid duplicates
          if (!edges.find(e => e.id === edge.id)) {
            edges.push(edge);
          }
        }
      }
    }

    return { nodes, edges };
  }
}
