/**
 * MCP Tools Registration
 * 
 * Registers all MEMI tools with the MCP server following JSON-RPC 2.0 protocol.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ErrorCode, McpError, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { MemoryGraph } from '../core/graph.js';
import { MemoryIngestion } from '../core/ingestion.js';
import { MemoryRetrieval } from '../core/retrieval.js';
import { MemoryReconstruction } from '../core/reconstruction.js';
import { ProjectManager } from '../core/projects.js';
import { TagManager } from '../core/tags.js';
import { MemoryAnalyzer } from '../core/analysis.js';
import { logger } from '../utils/logger.js';

interface MEMIComponents {
  graph: MemoryGraph;
  ingestion: MemoryIngestion;
  retrieval: MemoryRetrieval;
  reconstruction: MemoryReconstruction;
  projects: ProjectManager;
  tags: TagManager;
  analyzer: MemoryAnalyzer;
}

// Input validation schemas
const MemStoreSchema = z.object({
  content: z.string().min(1, 'Content cannot be empty'),
  source: z.string().min(1, 'Source cannot be empty'),
  sourceType: z.enum(['chat', 'document', 'log', 'manual']).optional().default('manual'),
  tags: z.array(z.string()).optional().default([]),
  metadata: z.record(z.any()).optional().default({}),
});

const MemSearchSchema = z.object({
  query: z.string().min(1, 'Query cannot be empty'),
  limit: z.number().int().min(1).max(100).optional().default(10),
  threshold: z.number().min(0).max(1).optional().default(0.7),
  filters: z.object({
    tags: z.array(z.string()).optional(),
    entities: z.array(z.string()).optional(),
    topics: z.array(z.string()).optional(),
    sourceType: z.array(z.enum(['chat', 'document', 'log', 'manual'])).optional(),
    source: z.string().optional(),
    dateRange: z.object({
      start: z.string().datetime().optional(),
      end: z.string().datetime().optional(),
    }).optional(),
  }).optional(),
});

const MemReconstructSchema = z.object({
  nodeId: z.string().min(1, 'Node ID cannot be empty'),
  maxNodes: z.number().int().min(1).max(100).optional().default(20),
  traversalDepth: z.number().int().min(1).max(10).optional().default(3),
  algorithm: z.enum(['dfs', 'bfs', 'weighted_walk']).optional().default('weighted_walk'),
  sortBy: z.enum(['chronological', 'relevance', 'topic_coherence']).optional().default('chronological'),
  includeMetadata: z.boolean().optional().default(true),
});

const MemGraphSchema = z.object({
  action: z.enum(['stats', 'export', 'visualize']),
  nodeIds: z.array(z.string()).optional(),
  format: z.enum(['json', 'graphml']).optional().default('json'),
});

// New tool schemas
const MemProjectCreateSchema = z.object({
  name: z.string().min(1, 'Project name cannot be empty'),
  description: z.string().optional().default(''),
  tags: z.array(z.string()).optional().default([]),
  metadata: z.record(z.any()).optional().default({}),
});

const MemProjectSwitchSchema = z.object({
  projectName: z.string().min(1, 'Project name cannot be empty'),
});

const MemUpdateSchema = z.object({
  nodeId: z.string().min(1, 'Node ID cannot be empty'),
  content: z.string().optional(),
  tags: z.array(z.string()).optional(),
  addTags: z.boolean().optional().default(false),
  metadata: z.record(z.any()).optional(),
});

const MemDeleteSchema = z.object({
  nodeId: z.string().min(1, 'Node ID cannot be empty'),
  confirm: z.boolean().default(false),
});

const MemGetSchema = z.object({
  nodeId: z.string().min(1, 'Node ID cannot be empty'),
  includeRelated: z.boolean().optional().default(false),
});

const MemRelateSchema = z.object({
  fromNodeId: z.string().min(1, 'From node ID cannot be empty'),
  toNodeId: z.string().min(1, 'To node ID cannot be empty'),
  relationshipType: z.enum(['temporal_next', 'temporal_previous', 'references', 'similar_to', 'contradicts', 'expands_on', 'part_of', 'contains', 'related_to']),
  weight: z.number().min(0).max(1).optional().default(1.0),
  description: z.string().optional(),
});

const MemTagsMergeSchema = z.object({
  fromTag: z.string().min(1, 'From tag cannot be empty'),
  toTag: z.string().min(1, 'To tag cannot be empty'),
});

const MemTagsRenameSchema = z.object({
  oldTag: z.string().min(1, 'Old tag cannot be empty'),
  newTag: z.string().min(1, 'New tag cannot be empty'),
});

const MemAnalyzeSchema = z.object({
  type: z.enum(['project', 'timeRange', 'topic']).optional().default('project'),
  projectId: z.string().optional(),
  dateRange: z.object({
    start: z.string().datetime(),
    end: z.string().datetime(),
  }).optional(),
  tags: z.array(z.string()).optional(),
});

const MemTimelineSchema = z.object({
  projectId: z.string().optional(),
  groupBy: z.enum(['day', 'week', 'month']).optional().default('day'),
});

const MemSearchSimilarSchema = z.object({
  nodeId: z.string().min(1, 'Node ID cannot be empty'),
  threshold: z.number().min(0).max(1).optional().default(0.7),
  limit: z.number().int().min(1).max(50).optional().default(10),
});

export async function registerTools(server: Server, components: MEMIComponents): Promise<void> {
  const { graph, ingestion, retrieval, reconstruction, projects, tags, analyzer } = components;

  // Register individual tool handlers
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        // Original tools
        case 'mem-store':
          return await handleMemStore(args, ingestion, projects);
        case 'mem-search':
          return await handleMemSearch(args, retrieval);
        case 'mem-reconstruct':
          return await handleMemReconstruct(args, reconstruction);
        case 'mem-graph':
          return await handleMemGraph(args, graph);

        // Project management tools
        case 'mem-project-create':
          return await handleMemProjectCreate(args, projects);
        case 'mem-project-list':
          return await handleMemProjectList(args, projects);
        case 'mem-project-switch':
          return await handleMemProjectSwitch(args, projects);

        // Memory CRUD tools
        case 'mem-update':
          return await handleMemUpdate(args, graph);
        case 'mem-delete':
          return await handleMemDelete(args, graph);
        case 'mem-get':
          return await handleMemGet(args, graph);
        case 'mem-relate':
          return await handleMemRelate(args, graph);

        // Tag management tools
        case 'mem-tags-list':
          return await handleMemTagsList(args, tags);
        case 'mem-tags-merge':
          return await handleMemTagsMerge(args, tags);
        case 'mem-tags-rename':
          return await handleMemTagsRename(args, tags);

        // Analysis tools
        case 'mem-analyze':
          return await handleMemAnalyze(args, analyzer);
        case 'mem-timeline':
          return await handleMemTimeline(args, analyzer);
        case 'mem-search-similar':
          return await handleMemSearchSimilar(args, analyzer);

        default:
          throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
      }
    } catch (error) {
      logger.error(`Error in tool ${name}:`, error);
      if (error instanceof McpError) {
        throw error;
      }
      throw new McpError(
        ErrorCode.InternalError,
        `Tool execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  });

  // Register tool definitions
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'mem-store',
          description: 'Store text content as memory fragments in the graph',
          inputSchema: {
            type: 'object',
            properties: {
              content: {
                type: 'string',
                description: 'Text content to store as memory',
              },
              source: {
                type: 'string',
                description: 'Source identifier for the content',
              },
              sourceType: {
                type: 'string',
                enum: ['chat', 'document', 'log', 'manual'],
                description: 'Type of source',
                default: 'manual',
              },
              tags: {
                type: 'array',
                items: { type: 'string' },
                description: 'Tags to associate with the memory',
                default: [],
              },
              metadata: {
                type: 'object',
                description: 'Additional metadata for the memory',
                default: {},
              },
            },
            required: ['content', 'source'],
          },
        },
        {
          name: 'mem-search',
          description: 'Search for memories using natural language queries',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Natural language search query',
              },
              limit: {
                type: 'number',
                description: 'Maximum number of results to return',
                default: 10,
                minimum: 1,
                maximum: 100,
              },
              threshold: {
                type: 'number',
                description: 'Minimum similarity threshold (0-1)',
                default: 0.7,
                minimum: 0,
                maximum: 1,
              },
              filters: {
                type: 'object',
                description: 'Optional filters to apply to search results',
                properties: {
                  tags: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Filter by tags',
                  },
                  entities: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Filter by entities',
                  },
                  topics: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Filter by topics',
                  },
                  sourceType: {
                    type: 'array',
                    items: {
                      type: 'string',
                      enum: ['chat', 'document', 'log', 'manual'],
                    },
                    description: 'Filter by source type',
                  },
                  source: {
                    type: 'string',
                    description: 'Filter by source',
                  },
                  dateRange: {
                    type: 'object',
                    properties: {
                      start: {
                        type: 'string',
                        format: 'date-time',
                        description: 'Start date for filtering',
                      },
                      end: {
                        type: 'string',
                        format: 'date-time',
                        description: 'End date for filtering',
                      },
                    },
                  },
                },
              },
            },
            required: ['query'],
          },
        },
        {
          name: 'mem-reconstruct',
          description: 'Reconstruct a coherent narrative from memory fragments',
          inputSchema: {
            type: 'object',
            properties: {
              nodeId: {
                type: 'string',
                description: 'Starting node ID for reconstruction',
              },
              maxNodes: {
                type: 'number',
                description: 'Maximum number of nodes to include',
                default: 20,
                minimum: 1,
                maximum: 100,
              },
              traversalDepth: {
                type: 'number',
                description: 'Maximum depth for graph traversal',
                default: 3,
                minimum: 1,
                maximum: 10,
              },
              algorithm: {
                type: 'string',
                enum: ['dfs', 'bfs', 'weighted_walk'],
                description: 'Traversal algorithm to use',
                default: 'weighted_walk',
              },
              sortBy: {
                type: 'string',
                enum: ['chronological', 'relevance', 'topic_coherence'],
                description: 'How to sort the reconstructed narrative',
                default: 'chronological',
              },
              includeMetadata: {
                type: 'boolean',
                description: 'Whether to include metadata in the narrative',
                default: true,
              },
            },
            required: ['nodeId'],
          },
        },
        {
          name: 'mem-graph',
          description: 'Perform graph operations like stats, export, or visualization',
          inputSchema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['stats', 'export', 'visualize'],
                description: 'Action to perform on the graph',
              },
              nodeIds: {
                type: 'array',
                items: { type: 'string' },
                description: 'Specific node IDs for export (optional)',
              },
              format: {
                type: 'string',
                enum: ['json', 'graphml'],
                description: 'Export format',
                default: 'json',
              },
            },
            required: ['action'],
          },
        },
        {
          name: 'mem-project-create',
          description: 'Create a new project/context for organizing memories',
          inputSchema: {
            type: 'object',
            properties: {
              name: {
                type: 'string',
                description: 'Project name',
              },
              description: {
                type: 'string',
                description: 'Project description',
                default: '',
              },
              tags: {
                type: 'array',
                items: { type: 'string' },
                description: 'Project tags',
                default: [],
              },
              metadata: {
                type: 'object',
                description: 'Additional project metadata',
                default: {},
              },
            },
            required: ['name'],
          },
        },
        {
          name: 'mem-project-list',
          description: 'List all available projects',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'mem-project-switch',
          description: 'Switch to a specific project context',
          inputSchema: {
            type: 'object',
            properties: {
              projectName: {
                type: 'string',
                description: 'Name of the project to switch to',
              },
            },
            required: ['projectName'],
          },
        },
        {
          name: 'mem-update',
          description: 'Update content or metadata of a memory',
          inputSchema: {
            type: 'object',
            properties: {
              nodeId: {
                type: 'string',
                description: 'ID of the memory to update',
              },
              content: {
                type: 'string',
                description: 'New content (optional)',
              },
              tags: {
                type: 'array',
                items: { type: 'string' },
                description: 'New tags',
              },
              addTags: {
                type: 'boolean',
                description: 'Whether to add tags instead of replacing',
                default: false,
              },
              metadata: {
                type: 'object',
                description: 'Additional metadata to update',
              },
            },
            required: ['nodeId'],
          },
        },
        {
          name: 'mem-delete',
          description: 'Delete a specific memory',
          inputSchema: {
            type: 'object',
            properties: {
              nodeId: {
                type: 'string',
                description: 'ID of the memory to delete',
              },
              confirm: {
                type: 'boolean',
                description: 'Confirmation flag (must be true)',
                default: false,
              },
            },
            required: ['nodeId'],
          },
        },
        {
          name: 'mem-get',
          description: 'Get a specific memory by ID',
          inputSchema: {
            type: 'object',
            properties: {
              nodeId: {
                type: 'string',
                description: 'ID of the memory to retrieve',
              },
              includeRelated: {
                type: 'boolean',
                description: 'Include related memories information',
                default: false,
              },
            },
            required: ['nodeId'],
          },
        },
        {
          name: 'mem-relate',
          description: 'Create manual relationships between memories',
          inputSchema: {
            type: 'object',
            properties: {
              fromNodeId: {
                type: 'string',
                description: 'Source memory ID',
              },
              toNodeId: {
                type: 'string',
                description: 'Target memory ID',
              },
              relationshipType: {
                type: 'string',
                enum: ['temporal_next', 'temporal_previous', 'references', 'similar_to', 'contradicts', 'expands_on', 'part_of', 'contains', 'related_to'],
                description: 'Type of relationship',
              },
              weight: {
                type: 'number',
                description: 'Relationship weight (0-1)',
                default: 1.0,
                minimum: 0,
                maximum: 1,
              },
              description: {
                type: 'string',
                description: 'Optional description of the relationship',
              },
            },
            required: ['fromNodeId', 'toNodeId', 'relationshipType'],
          },
        },
        {
          name: 'mem-tags-list',
          description: 'List all tags with statistics',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'mem-tags-merge',
          description: 'Merge two tags into one',
          inputSchema: {
            type: 'object',
            properties: {
              fromTag: {
                type: 'string',
                description: 'Tag to merge from',
              },
              toTag: {
                type: 'string',
                description: 'Tag to merge into',
              },
            },
            required: ['fromTag', 'toTag'],
          },
        },
        {
          name: 'mem-tags-rename',
          description: 'Rename a tag across all memories',
          inputSchema: {
            type: 'object',
            properties: {
              oldTag: {
                type: 'string',
                description: 'Current tag name',
              },
              newTag: {
                type: 'string',
                description: 'New tag name',
              },
            },
            required: ['oldTag', 'newTag'],
          },
        },
        {
          name: 'mem-analyze',
          description: 'Analyze memories with various filters',
          inputSchema: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: ['project', 'timeRange', 'topic'],
                description: 'Type of analysis',
                default: 'project',
              },
              projectId: {
                type: 'string',
                description: 'Project ID to analyze',
              },
              dateRange: {
                type: 'object',
                properties: {
                  start: {
                    type: 'string',
                    format: 'date-time',
                    description: 'Start date',
                  },
                  end: {
                    type: 'string',
                    format: 'date-time',
                    description: 'End date',
                  },
                },
              },
              tags: {
                type: 'array',
                items: { type: 'string' },
                description: 'Tags to filter by',
              },
            },
          },
        },
        {
          name: 'mem-timeline',
          description: 'Generate timeline of memories',
          inputSchema: {
            type: 'object',
            properties: {
              projectId: {
                type: 'string',
                description: 'Project ID to generate timeline for',
              },
              groupBy: {
                type: 'string',
                enum: ['day', 'week', 'month'],
                description: 'How to group timeline entries',
                default: 'day',
              },
            },
          },
        },
        {
          name: 'mem-search-similar',
          description: 'Find memories similar to a specific memory',
          inputSchema: {
            type: 'object',
            properties: {
              nodeId: {
                type: 'string',
                description: 'ID of the reference memory',
              },
              threshold: {
                type: 'number',
                description: 'Similarity threshold (0-1)',
                default: 0.7,
                minimum: 0,
                maximum: 1,
              },
              limit: {
                type: 'number',
                description: 'Maximum number of results',
                default: 10,
                minimum: 1,
                maximum: 50,
              },
            },
            required: ['nodeId'],
          },
        },
      ],
    };
  });

  logger.info('MEMI tools registered successfully');
}

async function handleMemStore(args: any, ingestion: MemoryIngestion, projects: ProjectManager) {
  const validated = MemStoreSchema.parse(args);

  // Get current project context
  const currentProjectId = projects.getCurrentProject();
  let projectName: string | undefined;

  if (currentProjectId) {
    const project = await projects.getProject(currentProjectId);
    projectName = project?.name;
  }

  const result = await ingestion.ingestText(
    validated.content,
    validated.source,
    validated.sourceType,
    {
      tags: validated.tags,
      projectId: currentProjectId || undefined,
      projectName,
      ...validated.metadata,
    }
  );

  return {
    content: [
      {
        type: 'text',
        text: `Successfully stored memory with ${result.fragmentsCreated} fragments and ${result.edgesCreated} relationships. Processing time: ${result.processingTime}ms${currentProjectId ? ` (Project: ${projectName})` : ''}`,
      },
    ],
  };
}

async function handleMemSearch(args: any, retrieval: MemoryRetrieval) {
  const validated = MemSearchSchema.parse(args);
  
  const searchQuery = {
    text: validated.query,
    limit: validated.limit,
    threshold: validated.threshold,
    filters: validated.filters ? {
      ...validated.filters,
      dateRange: validated.filters.dateRange ? {
        start: validated.filters.dateRange.start ? new Date(validated.filters.dateRange.start) : undefined,
        end: validated.filters.dateRange.end ? new Date(validated.filters.dateRange.end) : undefined,
      } : undefined,
    } : {},
  };

  const results = await retrieval.search(searchQuery);

  const formattedResults = results.map((result, index) => ({
    rank: index + 1,
    score: result.score.toFixed(3),
    content: result.node.content.substring(0, 200) + (result.node.content.length > 200 ? '...' : ''),
    source: result.node.metadata.source,
    tags: result.node.metadata.tags,
    nodeId: result.node.id,
  }));

  return {
    content: [
      {
        type: 'text',
        text: `Found ${results.length} relevant memories:\n\n${formattedResults.map(r => 
          `${r.rank}. [Score: ${r.score}] ${r.content}\n   Source: ${r.source} | Tags: ${r.tags.join(', ')} | ID: ${r.nodeId}`
        ).join('\n\n')}`,
      },
    ],
  };
}

async function handleMemReconstruct(args: any, reconstruction: MemoryReconstruction) {
  const validated = MemReconstructSchema.parse(args);
  
  const result = await reconstruction.reconstruct(validated.nodeId, {
    maxNodes: validated.maxNodes,
    traversalDepth: validated.traversalDepth,
    algorithm: validated.algorithm,
    sortBy: validated.sortBy,
    includeMetadata: validated.includeMetadata,
  });

  return {
    content: [
      {
        type: 'text',
        text: `Reconstructed narrative (${result.metadata.totalNodes} nodes, coherence: ${result.metadata.coherenceScore.toFixed(2)}):\n\n${result.narrative}`,
      },
    ],
  };
}

async function handleMemGraph(args: any, graph: MemoryGraph) {
  const validated = MemGraphSchema.parse(args);
  
  switch (validated.action) {
    case 'stats':
      const stats = await graph.getStats();
      return {
        content: [
          {
            type: 'text',
            text: `Graph Statistics:
- Total Nodes: ${stats.totalNodes}
- Total Edges: ${stats.totalEdges}
- Average Connections: ${stats.averageConnections.toFixed(2)}
- Date Range: ${stats.dateRange.earliest.toLocaleDateString()} to ${stats.dateRange.latest.toLocaleDateString()}`,
          },
        ],
      };

    case 'export':
      const exportData = validated.nodeIds 
        ? await graph.exportSubgraph(validated.nodeIds)
        : { nodes: [], edges: [] }; // Full export would need implementation
      
      return {
        content: [
          {
            type: 'text',
            text: `Exported ${exportData.nodes.length} nodes and ${exportData.edges.length} edges in ${validated.format} format`,
          },
        ],
      };

    case 'visualize':
      return {
        content: [
          {
            type: 'text',
            text: 'Graph visualization would be implemented here. Consider using D3.js or Cytoscape.js for interactive visualization.',
          },
        ],
      };

    default:
      throw new McpError(ErrorCode.InvalidParams, `Unknown graph action: ${validated.action}`);
  }
}

// Project management handlers
async function handleMemProjectCreate(args: any, projects: ProjectManager) {
  const validated = MemProjectCreateSchema.parse(args);

  const project = await projects.createProject(
    validated.name,
    validated.description,
    validated.tags,
    validated.metadata
  );

  return {
    content: [
      {
        type: 'text',
        text: `Created project "${project.name}" (ID: ${project.id})`,
      },
    ],
  };
}

async function handleMemProjectList(args: any, projects: ProjectManager) {
  const projectList = await projects.listProjects();
  const currentProject = projects.getCurrentProject();

  const projectsText = projectList.map(project => {
    const current = project.id === currentProject ? ' (CURRENT)' : '';
    return `• ${project.name}${current} - ${project.description || 'No description'} (${project.tags.length} tags)`;
  }).join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `Projects (${projectList.length} total):\n${projectsText || 'No projects found'}`,
      },
    ],
  };
}

async function handleMemProjectSwitch(args: any, projects: ProjectManager) {
  const validated = MemProjectSwitchSchema.parse(args);

  const project = await projects.getProjectByName(validated.projectName);
  if (!project) {
    throw new McpError(ErrorCode.InvalidParams, `Project "${validated.projectName}" not found`);
  }

  projects.setCurrentProject(project.id);

  return {
    content: [
      {
        type: 'text',
        text: `Switched to project "${project.name}"`,
      },
    ],
  };
}

// Memory CRUD handlers
async function handleMemUpdate(args: any, graph: MemoryGraph) {
  const validated = MemUpdateSchema.parse(args);

  const existing = await graph.getNode(validated.nodeId);
  if (!existing) {
    throw new McpError(ErrorCode.InvalidParams, `Memory with ID ${validated.nodeId} not found`);
  }

  const updatedMetadata = { ...existing.metadata };

  if (validated.tags) {
    if (validated.addTags) {
      updatedMetadata.tags = [...new Set([...existing.metadata.tags, ...validated.tags])];
    } else {
      updatedMetadata.tags = validated.tags;
    }
  }

  if (validated.metadata) {
    Object.assign(updatedMetadata, validated.metadata);
  }

  const updates = {
    content: validated.content || existing.content,
    metadata: updatedMetadata,
  };

  await graph.updateNode(validated.nodeId, updates);

  return {
    content: [
      {
        type: 'text',
        text: `Updated memory ${validated.nodeId}`,
      },
    ],
  };
}

async function handleMemDelete(args: any, graph: MemoryGraph) {
  const validated = MemDeleteSchema.parse(args);

  if (!validated.confirm) {
    throw new McpError(ErrorCode.InvalidParams, 'Must set confirm=true to delete memory');
  }

  const existing = await graph.getNode(validated.nodeId);
  if (!existing) {
    throw new McpError(ErrorCode.InvalidParams, `Memory with ID ${validated.nodeId} not found`);
  }

  await graph.deleteNode(validated.nodeId);

  return {
    content: [
      {
        type: 'text',
        text: `Deleted memory ${validated.nodeId}`,
      },
    ],
  };
}

async function handleMemGet(args: any, graph: MemoryGraph) {
  const validated = MemGetSchema.parse(args);

  const node = await graph.getNode(validated.nodeId);
  if (!node) {
    throw new McpError(ErrorCode.InvalidParams, `Memory with ID ${validated.nodeId} not found`);
  }

  let result = `Memory ${node.id}:
Content: ${node.content}
Tags: ${node.metadata.tags.join(', ')}
Source: ${node.metadata.source} (${node.metadata.sourceType})
Created: ${node.createdAt.toISOString()}`;

  if (validated.includeRelated) {
    const edges = await graph.getNodeEdges(validated.nodeId);
    result += `\nRelated memories: ${edges.length} connections`;
  }

  return {
    content: [
      {
        type: 'text',
        text: result,
      },
    ],
  };
}

async function handleMemRelate(args: any, graph: MemoryGraph) {
  const validated = MemRelateSchema.parse(args);

  const fromNode = await graph.getNode(validated.fromNodeId);
  const toNode = await graph.getNode(validated.toNodeId);

  if (!fromNode) {
    throw new McpError(ErrorCode.InvalidParams, `Source memory ${validated.fromNodeId} not found`);
  }
  if (!toNode) {
    throw new McpError(ErrorCode.InvalidParams, `Target memory ${validated.toNodeId} not found`);
  }

  const edge = await graph.createEdge(
    validated.fromNodeId,
    validated.toNodeId,
    validated.relationshipType,
    validated.weight,
    validated.description ? {
      confidence: 1.0,
      source: 'manual',
      description: validated.description
    } : undefined
  );

  return {
    content: [
      {
        type: 'text',
        text: `Created ${validated.relationshipType} relationship between memories (weight: ${validated.weight})`,
      },
    ],
  };
}

// Tag management handlers
async function handleMemTagsList(args: any, tags: TagManager) {
  const allTags = await tags.getAllTags();

  const tagsText = allTags.slice(0, 20).map(tagInfo =>
    `• ${tagInfo.tag} (${tagInfo.count} uses, projects: ${tagInfo.projects.join(', ')}, last used: ${tagInfo.lastUsed.toLocaleDateString()})`
  ).join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `Tags (${allTags.length} total, showing top 20):\n${tagsText || 'No tags found'}`,
      },
    ],
  };
}

async function handleMemTagsMerge(args: any, tags: TagManager) {
  const validated = MemTagsMergeSchema.parse(args);

  const updatedCount = await tags.mergeTags(validated.fromTag, validated.toTag);

  return {
    content: [
      {
        type: 'text',
        text: `Merged tag "${validated.fromTag}" into "${validated.toTag}" in ${updatedCount} memories`,
      },
    ],
  };
}

async function handleMemTagsRename(args: any, tags: TagManager) {
  const validated = MemTagsRenameSchema.parse(args);

  const updatedCount = await tags.renameTag(validated.oldTag, validated.newTag);

  return {
    content: [
      {
        type: 'text',
        text: `Renamed tag "${validated.oldTag}" to "${validated.newTag}" in ${updatedCount} memories`,
      },
    ],
  };
}

// Analysis handlers
async function handleMemAnalyze(args: any, analyzer: MemoryAnalyzer) {
  const validated = MemAnalyzeSchema.parse(args);

  const filters: any = {};

  if (validated.projectId) {
    filters.projectId = validated.projectId;
  }

  if (validated.dateRange) {
    filters.dateRange = {
      start: new Date(validated.dateRange.start),
      end: new Date(validated.dateRange.end),
    };
  }

  if (validated.tags) {
    filters.tags = validated.tags;
  }

  const analysis = await analyzer.analyzeMemories(filters);

  const result = `Memory Analysis:
Total memories: ${analysis.totalMemories}
Average content length: ${Math.round(analysis.averageContentLength)} characters
Connection density: ${(analysis.connectionDensity * 100).toFixed(2)}%

Top tags: ${analysis.topTags.slice(0, 5).map(t => `${t.tag} (${t.count})`).join(', ')}
Top entities: ${analysis.topEntities.slice(0, 5).map(e => `${e.entity} (${e.count})`).join(', ')}
Top topics: ${analysis.topTopics.slice(0, 5).map(t => `${t.topic} (${t.count})`).join(', ')}

Time distribution: ${analysis.timeDistribution.length} different periods`;

  return {
    content: [
      {
        type: 'text',
        text: result,
      },
    ],
  };
}

async function handleMemTimeline(args: any, analyzer: MemoryAnalyzer) {
  const validated = MemTimelineSchema.parse(args);

  const timeline = await analyzer.generateTimeline(validated.projectId, validated.groupBy);

  const timelineText = timeline.slice(0, 10).map(entry =>
    `${entry.date.toLocaleDateString()}: ${entry.count} memories`
  ).join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `Timeline (${timeline.length} periods, showing recent 10):\n${timelineText || 'No timeline data'}`,
      },
    ],
  };
}

async function handleMemSearchSimilar(args: any, analyzer: MemoryAnalyzer) {
  const validated = MemSearchSimilarSchema.parse(args);

  const similar = await analyzer.findSimilarMemories(
    validated.nodeId,
    validated.threshold,
    validated.limit
  );

  const similarText = similar.map((sim, index) =>
    `${index + 1}. Similarity: ${(sim.similarity * 100).toFixed(1)}% - ${sim.node.content.substring(0, 100)}...`
  ).join('\n');

  return {
    content: [
      {
        type: 'text',
        text: `Similar memories (${similar.length} found):\n${similarText || 'No similar memories found'}`,
      },
    ],
  };
}
