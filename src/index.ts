#!/usr/bin/env node

/**
 * MEMI - Memory Management Interface MCP Server
 * 
 * A Model Context Protocol server that implements a graph-based memory system
 * for storing, searching, and reconstructing semantic memories.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
// MCP types will be imported by registerTools

import { MemoryGraph } from './core/graph.js';
import { MemoryStorage } from './storage/persistence.js';
import { MemoryIngestion } from './core/ingestion.js';
import { MemoryRetrieval } from './core/retrieval.js';
import { MemoryReconstruction } from './core/reconstruction.js';
import { ProjectManager } from './core/projects.js';
import { TagManager } from './core/tags.js';
import { MemoryAnalyzer } from './core/analysis.js';
import { registerTools } from './tools/index.js';
import { logger } from './utils/logger.js';
import { handleError, withRetry } from './utils/errors.js';

class MEMIServer {
  private server: Server;
  private storage!: MemoryStorage;
  private graph!: MemoryGraph;
  private ingestion!: MemoryIngestion;
  private retrieval!: MemoryRetrieval;
  private reconstruction!: MemoryReconstruction;
  private projects!: ProjectManager;
  private tags!: TagManager;
  private analyzer!: MemoryAnalyzer;

  constructor() {
    this.server = new Server(
      {
        name: 'memi-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupErrorHandling();
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Starting MEMI MCP Server initialization...');

      // Initialize storage layer with retry mechanism
      logger.info('Initializing storage layer...');
      this.storage = new MemoryStorage();
      await withRetry(
        () => this.storage.initialize(),
        3,
        2000,
        'Storage initialization'
      );

      // Initialize core components
      logger.info('Initializing core components...');
      this.graph = new MemoryGraph(this.storage);
      this.ingestion = new MemoryIngestion(this.graph);
      this.retrieval = new MemoryRetrieval(this.graph);
      this.reconstruction = new MemoryReconstruction(this.graph);
      this.projects = new ProjectManager(this.storage);
      this.tags = new TagManager(this.storage);
      this.analyzer = new MemoryAnalyzer(this.storage);

      // Register MCP tools
      logger.info('Registering MCP tools...');
      await registerTools(this.server, {
        graph: this.graph,
        ingestion: this.ingestion,
        retrieval: this.retrieval,
        reconstruction: this.reconstruction,
        projects: this.projects,
        tags: this.tags,
        analyzer: this.analyzer,
      });

      logger.info('MEMI MCP Server initialized successfully');
    } catch (error) {
      const mcpError = handleError(error, 'Server initialization');
      logger.error('Failed to initialize MEMI server:', mcpError);

      // Log additional debugging information
      logger.error('Environment variables:', {
        MEMI_DB_PATH: process.env.MEMI_DB_PATH,
        MEMI_LOG_LEVEL: process.env.MEMI_LOG_LEVEL,
        MEMI_EMBEDDING_PROVIDER: process.env.MEMI_EMBEDDING_PROVIDER,
        CWD: process.cwd(),
        HOME: process.env.HOME,
      });

      throw mcpError;
    }
  }

  private setupErrorHandling(): void {
    // Tool handlers will be registered by registerTools function
    // No need to register ListToolsRequestSchema here as it's done in registerTools
  }

  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    logger.info('MEMI MCP Server started and listening on stdio');
  }

  async shutdown(): Promise<void> {
    try {
      await this.storage?.close();
      logger.info('MEMI MCP Server shutdown complete');
    } catch (error) {
      logger.error('Error during shutdown:', error);
    }
  }
}

// Main execution
async function main(): Promise<void> {
  const server = new MEMIServer();
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Received SIGINT, shutting down gracefully...');
    await server.shutdown();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    logger.info('Received SIGTERM, shutting down gracefully...');
    await server.shutdown();
    process.exit(0);
  });

  try {
    await server.initialize();
    await server.start();
  } catch (error) {
    logger.error('Failed to start MEMI server:', error);
    process.exit(1);
  }
}

// Only run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    logger.error('Unhandled error in main:', error);
    process.exit(1);
  });
}

export { MEMIServer };
