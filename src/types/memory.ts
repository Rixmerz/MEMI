/**
 * Type definitions for the MEMI memory system
 */

export interface MemoryNode {
  id: string;
  content: string;
  metadata: MemoryMetadata;
  embedding?: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MemoryMetadata {
  source: string;
  sourceType: 'chat' | 'document' | 'log' | 'manual';
  tags: string[];
  entities: string[];
  topics: string[];
  timestamp?: Date;
  chunkIndex?: number;
  totalChunks?: number;
  language?: string;
  confidence?: number;
  projectId?: string;
  projectName?: string;
}

export interface MemoryEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  relationshipType: RelationshipType;
  weight: number;
  metadata?: EdgeMetadata;
  createdAt: Date;
}

export interface EdgeMetadata {
  confidence: number;
  source: 'semantic' | 'temporal' | 'manual' | 'inferred';
  description?: string;
}

export type RelationshipType = 
  | 'references'
  | 'similar_to'
  | 'contradicts'
  | 'expands_on'
  | 'temporal_next'
  | 'temporal_previous'
  | 'part_of'
  | 'contains'
  | 'related_to';

export interface MemoryFragment {
  text: string;
  startIndex: number;
  endIndex: number;
  tokens: number;
  metadata: Partial<MemoryMetadata>;
}

export interface SearchQuery {
  text: string;
  filters?: SearchFilters;
  limit?: number;
  threshold?: number;
}

export interface SearchFilters {
  tags?: string[];
  entities?: string[];
  topics?: string[];
  sourceType?: MemoryMetadata['sourceType'][];
  dateRange?: {
    start?: Date;
    end?: Date;
  };
  source?: string;
}

export interface SearchResult {
  node: MemoryNode;
  score: number;
  relevantEdges: MemoryEdge[];
}

export interface ReconstructionOptions {
  maxNodes?: number;
  traversalDepth?: number;
  algorithm?: 'dfs' | 'bfs' | 'weighted_walk';
  sortBy?: 'chronological' | 'relevance' | 'topic_coherence';
  includeMetadata?: boolean;
}

export interface ReconstructedMemory {
  narrative: string;
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  metadata: {
    totalNodes: number;
    coherenceScore: number;
    reconstructionMethod: string;
    timestamp: Date;
  };
}

export interface GraphExport {
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  metadata: {
    exportDate: Date;
    totalNodes: number;
    totalEdges: number;
    version: string;
  };
}

export interface IngestionResult {
  nodeId: string;
  fragmentsCreated: number;
  edgesCreated: number;
  processingTime: number;
  metadata: MemoryMetadata;
}

export interface GraphStats {
  totalNodes: number;
  totalEdges: number;
  averageConnections: number;
  topTags: Array<{ tag: string; count: number }>;
  topEntities: Array<{ entity: string; count: number }>;
  topTopics: Array<{ topic: string; count: number }>;
  dateRange: {
    earliest: Date;
    latest: Date;
  };
}

// New interfaces for additional tools
export interface Project {
  id: string;
  name: string;
  description: string;
  tags: string[];
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectStats {
  totalMemories: number;
  totalConnections: number;
  topTags: Array<{ tag: string; count: number }>;
  dateRange: {
    earliest: Date;
    latest: Date;
  };
}

export interface TagInfo {
  tag: string;
  count: number;
  projects: string[];
  lastUsed: Date;
}

export interface MemoryAnalysis {
  totalMemories: number;
  timeDistribution: Array<{ period: string; count: number }>;
  topTags: Array<{ tag: string; count: number }>;
  topEntities: Array<{ entity: string; count: number }>;
  topTopics: Array<{ topic: string; count: number }>;
  connectionDensity: number;
  averageContentLength: number;
}

export interface TimelineEntry {
  date: Date;
  memories: MemoryNode[];
  count: number;
}

export interface SimilarMemory {
  node: MemoryNode;
  similarity: number;
  sharedTags: string[];
  sharedEntities: string[];
}
