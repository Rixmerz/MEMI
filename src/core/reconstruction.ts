/**
 * Memory Reconstruction Engine
 * 
 * Implements algorithms for reconstructing coherent narratives from
 * graph fragments using DFS/BFS traversal and contextual stitching.
 */

import { MemoryGraph } from './graph.js';
import { MemoryNode, MemoryEdge, ReconstructionOptions, ReconstructedMemory, RelationshipType } from '../types/memory.js';
import { logger } from '../utils/logger.js';

export class MemoryReconstruction {
  private graph: MemoryGraph;

  constructor(graph: MemoryGraph) {
    this.graph = graph;
  }

  /**
   * Reconstruct a coherent narrative from a starting node or query
   */
  async reconstruct(
    startingNodeId: string,
    options: ReconstructionOptions = {}
  ): Promise<ReconstructedMemory> {
    const {
      maxNodes = 20,
      traversalDepth = 3,
      algorithm = 'weighted_walk',
      sortBy = 'chronological',
      includeMetadata = true,
    } = options;

    logger.debug(`Reconstructing memory from node ${startingNodeId} using ${algorithm}`);

    try {
      // Get the starting node
      const startingNode = await this.graph.getNode(startingNodeId);
      if (!startingNode) {
        throw new Error(`Starting node ${startingNodeId} not found`);
      }

      // Collect related nodes using the specified algorithm
      const { nodes, edges } = await this.collectRelatedNodes(
        startingNode,
        maxNodes,
        traversalDepth,
        algorithm
      );

      // Sort nodes according to the specified criteria
      const sortedNodes = this.sortNodes(nodes, sortBy);

      // Stitch the narrative together
      const narrative = this.stitchNarrative(sortedNodes, includeMetadata);

      // Calculate coherence score
      const coherenceScore = this.calculateCoherenceScore(sortedNodes, edges);

      const reconstructedMemory: ReconstructedMemory = {
        narrative,
        nodes: sortedNodes,
        edges,
        metadata: {
          totalNodes: sortedNodes.length,
          coherenceScore,
          reconstructionMethod: algorithm,
          timestamp: new Date(),
        },
      };

      logger.debug(`Reconstructed narrative with ${sortedNodes.length} nodes, coherence: ${coherenceScore.toFixed(2)}`);
      return reconstructedMemory;

    } catch (error) {
      logger.error('Error during memory reconstruction:', error);
      throw error;
    }
  }

  /**
   * Collect related nodes using different traversal algorithms
   */
  private async collectRelatedNodes(
    startingNode: MemoryNode,
    maxNodes: number,
    maxDepth: number,
    algorithm: 'dfs' | 'bfs' | 'weighted_walk'
  ): Promise<{ nodes: MemoryNode[]; edges: MemoryEdge[] }> {
    switch (algorithm) {
      case 'dfs':
        return await this.depthFirstTraversal(startingNode, maxNodes, maxDepth);
      case 'bfs':
        return await this.breadthFirstTraversal(startingNode, maxNodes, maxDepth);
      case 'weighted_walk':
        return await this.weightedRandomWalk(startingNode, maxNodes, maxDepth);
      default:
        throw new Error(`Unknown traversal algorithm: ${algorithm}`);
    }
  }

  /**
   * Depth-first traversal to collect related nodes
   */
  private async depthFirstTraversal(
    startingNode: MemoryNode,
    maxNodes: number,
    maxDepth: number
  ): Promise<{ nodes: MemoryNode[]; edges: MemoryEdge[] }> {
    const visited = new Set<string>();
    const nodes: MemoryNode[] = [];
    const edges: MemoryEdge[] = [];

    await this.dfsHelper(startingNode.id, 0, maxDepth, maxNodes, visited, nodes, edges);

    return { nodes, edges };
  }

  private async dfsHelper(
    nodeId: string,
    currentDepth: number,
    maxDepth: number,
    maxNodes: number,
    visited: Set<string>,
    nodes: MemoryNode[],
    edges: MemoryEdge[]
  ): Promise<void> {
    if (currentDepth > maxDepth || nodes.length >= maxNodes || visited.has(nodeId)) {
      return;
    }

    visited.add(nodeId);
    const node = await this.graph.getNode(nodeId);
    if (node) {
      nodes.push(node);
    }

    const nodeEdges = await this.graph.getNodeEdges(nodeId);
    
    // Sort edges by weight and relationship priority
    const sortedEdges = this.sortEdgesByPriority(nodeEdges);

    for (const edge of sortedEdges) {
      if (nodes.length >= maxNodes) break;

      edges.push(edge);
      const nextNodeId = edge.fromNodeId === nodeId ? edge.toNodeId : edge.fromNodeId;
      
      await this.dfsHelper(nextNodeId, currentDepth + 1, maxDepth, maxNodes, visited, nodes, edges);
    }
  }

  /**
   * Breadth-first traversal to collect related nodes
   */
  private async breadthFirstTraversal(
    startingNode: MemoryNode,
    maxNodes: number,
    maxDepth: number
  ): Promise<{ nodes: MemoryNode[]; edges: MemoryEdge[] }> {
    const visited = new Set<string>();
    const nodes: MemoryNode[] = [startingNode];
    const edges: MemoryEdge[] = [];
    const queue: Array<{ nodeId: string; depth: number }> = [{ nodeId: startingNode.id, depth: 0 }];

    visited.add(startingNode.id);

    while (queue.length > 0 && nodes.length < maxNodes) {
      const { nodeId, depth } = queue.shift()!;

      if (depth >= maxDepth) continue;

      const nodeEdges = await this.graph.getNodeEdges(nodeId);
      const sortedEdges = this.sortEdgesByPriority(nodeEdges);

      for (const edge of sortedEdges) {
        if (nodes.length >= maxNodes) break;

        const nextNodeId = edge.fromNodeId === nodeId ? edge.toNodeId : edge.fromNodeId;
        
        if (!visited.has(nextNodeId)) {
          visited.add(nextNodeId);
          edges.push(edge);
          
          const nextNode = await this.graph.getNode(nextNodeId);
          if (nextNode) {
            nodes.push(nextNode);
            queue.push({ nodeId: nextNodeId, depth: depth + 1 });
          }
        }
      }
    }

    return { nodes, edges };
  }

  /**
   * Weighted random walk to collect related nodes
   */
  private async weightedRandomWalk(
    startingNode: MemoryNode,
    maxNodes: number,
    maxDepth: number
  ): Promise<{ nodes: MemoryNode[]; edges: MemoryEdge[] }> {
    const visited = new Set<string>();
    const nodes: MemoryNode[] = [startingNode];
    const edges: MemoryEdge[] = [];
    let currentNodeId = startingNode.id;

    visited.add(startingNode.id);

    for (let step = 0; step < maxDepth && nodes.length < maxNodes; step++) {
      const nodeEdges = await this.graph.getNodeEdges(currentNodeId);
      
      if (nodeEdges.length === 0) break;

      // Select next edge based on weights
      const selectedEdge = this.selectWeightedEdge(nodeEdges);
      const nextNodeId = selectedEdge.fromNodeId === currentNodeId ? selectedEdge.toNodeId : selectedEdge.fromNodeId;

      if (!visited.has(nextNodeId)) {
        visited.add(nextNodeId);
        edges.push(selectedEdge);
        
        const nextNode = await this.graph.getNode(nextNodeId);
        if (nextNode) {
          nodes.push(nextNode);
          currentNodeId = nextNodeId;
        }
      } else {
        // If we hit a visited node, try to find an unvisited neighbor
        const unvisitedEdges = nodeEdges.filter(edge => {
          const neighborId = edge.fromNodeId === currentNodeId ? edge.toNodeId : edge.fromNodeId;
          return !visited.has(neighborId);
        });

        if (unvisitedEdges.length > 0) {
          const selectedEdge = this.selectWeightedEdge(unvisitedEdges);
          const nextNodeId = selectedEdge.fromNodeId === currentNodeId ? selectedEdge.toNodeId : selectedEdge.fromNodeId;
          
          visited.add(nextNodeId);
          edges.push(selectedEdge);
          
          const nextNode = await this.graph.getNode(nextNodeId);
          if (nextNode) {
            nodes.push(nextNode);
            currentNodeId = nextNodeId;
          }
        } else {
          break; // No more unvisited neighbors
        }
      }
    }

    return { nodes, edges };
  }

  /**
   * Sort edges by priority (relationship type and weight)
   */
  private sortEdgesByPriority(edges: MemoryEdge[]): MemoryEdge[] {
    const relationshipPriority: Record<RelationshipType, number> = {
      'temporal_next': 1,
      'temporal_previous': 1,
      'expands_on': 2,
      'part_of': 3,
      'contains': 3,
      'references': 4,
      'similar_to': 5,
      'related_to': 6,
      'contradicts': 7,
    };

    return edges.sort((a, b) => {
      const priorityA = relationshipPriority[a.relationshipType] || 10;
      const priorityB = relationshipPriority[b.relationshipType] || 10;
      
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      
      return b.weight - a.weight; // Higher weight first
    });
  }

  /**
   * Select an edge based on weights (for random walk)
   */
  private selectWeightedEdge(edges: MemoryEdge[]): MemoryEdge {
    if (edges.length === 0) {
      throw new Error('Cannot select from empty edges array');
    }

    const totalWeight = edges.reduce((sum, edge) => sum + edge.weight, 0);
    let random = Math.random() * totalWeight;

    for (const edge of edges) {
      random -= edge.weight;
      if (random <= 0) {
        return edge;
      }
    }

    return edges[edges.length - 1]!; // Fallback to last edge
  }

  /**
   * Sort nodes according to specified criteria
   */
  private sortNodes(nodes: MemoryNode[], sortBy: 'chronological' | 'relevance' | 'topic_coherence'): MemoryNode[] {
    switch (sortBy) {
      case 'chronological':
        return nodes.sort((a, b) => {
          const dateA = a.metadata.timestamp || a.createdAt;
          const dateB = b.metadata.timestamp || b.createdAt;
          return dateA.getTime() - dateB.getTime();
        });
      
      case 'relevance':
        // For now, maintain the order from traversal (which considers edge weights)
        return nodes;
      
      case 'topic_coherence':
        // Group by topics and maintain chronological order within groups
        return this.sortByTopicCoherence(nodes);
      
      default:
        return nodes;
    }
  }

  private sortByTopicCoherence(nodes: MemoryNode[]): MemoryNode[] {
    // Group nodes by their primary topic
    const topicGroups = new Map<string, MemoryNode[]>();
    
    for (const node of nodes) {
      const primaryTopic = node.metadata.topics[0] || 'general';
      if (!topicGroups.has(primaryTopic)) {
        topicGroups.set(primaryTopic, []);
      }
      topicGroups.get(primaryTopic)!.push(node);
    }

    // Sort each group chronologically and concatenate
    const sortedNodes: MemoryNode[] = [];
    for (const group of topicGroups.values()) {
      group.sort((a, b) => {
        const dateA = a.metadata.timestamp || a.createdAt;
        const dateB = b.metadata.timestamp || b.createdAt;
        return dateA.getTime() - dateB.getTime();
      });
      sortedNodes.push(...group);
    }

    return sortedNodes;
  }

  /**
   * Stitch nodes together into a coherent narrative
   */
  private stitchNarrative(nodes: MemoryNode[], includeMetadata: boolean): string {
    if (nodes.length === 0) return '';

    const narrativeParts: string[] = [];

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node) continue;

      let part = node.content;

      const previousNode = nodes[i - 1];
      if (includeMetadata && (i === 0 || (previousNode && this.shouldIncludeMetadata(node, previousNode)))) {
        const metadataStr = this.formatMetadata(node);
        part = `${metadataStr}\n\n${part}`;
      }

      narrativeParts.push(part);
    }

    return narrativeParts.join('\n\n---\n\n');
  }

  private shouldIncludeMetadata(currentNode: MemoryNode, previousNode: MemoryNode): boolean {
    // Include metadata if source, topic, or significant time gap changes
    return (
      currentNode.metadata.source !== previousNode.metadata.source ||
      !this.arraysEqual(currentNode.metadata.topics, previousNode.metadata.topics) ||
      this.hasSignificantTimeGap(currentNode, previousNode)
    );
  }

  private formatMetadata(node: MemoryNode): string {
    const parts: string[] = [];
    
    if (node.metadata.source) {
      parts.push(`Source: ${node.metadata.source}`);
    }
    
    if (node.metadata.timestamp) {
      parts.push(`Date: ${node.metadata.timestamp.toLocaleDateString()}`);
    }
    
    if (node.metadata.topics.length > 0) {
      parts.push(`Topics: ${node.metadata.topics.join(', ')}`);
    }

    return `[${parts.join(' | ')}]`;
  }

  private arraysEqual(a: string[], b: string[]): boolean {
    return a.length === b.length && a.every((val, i) => val === b[i]);
  }

  private hasSignificantTimeGap(currentNode: MemoryNode, previousNode: MemoryNode): boolean {
    const currentTime = currentNode.metadata.timestamp || currentNode.createdAt;
    const previousTime = previousNode.metadata.timestamp || previousNode.createdAt;
    const timeDiff = Math.abs(currentTime.getTime() - previousTime.getTime());
    
    // Consider a gap of more than 1 hour as significant
    return timeDiff > 60 * 60 * 1000;
  }

  /**
   * Calculate coherence score based on node relationships and content similarity
   */
  private calculateCoherenceScore(nodes: MemoryNode[], edges: MemoryEdge[]): number {
    if (nodes.length <= 1) return 1.0;

    let totalScore = 0;
    let comparisons = 0;

    // Score based on edge connectivity
    const nodeIds = new Set(nodes.map(n => n.id));
    const relevantEdges = edges.filter(e => nodeIds.has(e.fromNodeId) && nodeIds.has(e.toNodeId));
    const connectivityScore = relevantEdges.length / Math.max(nodes.length - 1, 1);

    // Score based on topic consistency
    const allTopics = nodes.flatMap(n => n.metadata.topics);
    const uniqueTopics = new Set(allTopics);
    const topicConsistencyScore = allTopics.length > 0 ? 1 - (uniqueTopics.size / allTopics.length) : 0;

    // Score based on temporal consistency
    const timestamps = nodes
      .map(n => n.metadata.timestamp || n.createdAt)
      .sort((a, b) => a.getTime() - b.getTime());
    
    let temporalScore = 1.0;
    if (timestamps.length > 1) {
      const lastTimestamp = timestamps[timestamps.length - 1];
      const firstTimestamp = timestamps[0];
      if (lastTimestamp && firstTimestamp) {
        const timeSpan = lastTimestamp.getTime() - firstTimestamp.getTime();
        const avgGap = timeSpan / (timestamps.length - 1);
        // Penalize very large time gaps
        temporalScore = Math.max(0, 1 - (avgGap / (7 * 24 * 60 * 60 * 1000))); // Week threshold
      }
    }

    // Combine scores
    totalScore = (connectivityScore * 0.4) + (topicConsistencyScore * 0.3) + (temporalScore * 0.3);
    
    return Math.max(0, Math.min(1, totalScore));
  }
}
