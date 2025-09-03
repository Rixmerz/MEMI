/**
 * Storage and Persistence Layer
 * 
 * Manages SQLite database operations for memory nodes and edges.
 * Handles serialization, connection management, and data persistence.
 */

import sqlite3 from 'sqlite3';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';
import { MemoryNode, MemoryEdge, RelationshipType, GraphStats, Project } from '../types/memory.js';
import { logger } from '../utils/logger.js';

export class MemoryStorage {
  private db: sqlite3.Database | null = null;
  private dbPath: string;

  constructor(dbPath?: string) {
    // Use a safe default path in the user's home directory or current working directory
    const defaultPath = process.env.MEMI_DB_PATH ||
                       path.join(process.cwd(), 'memi_memory.db');
    this.dbPath = dbPath || defaultPath;

    logger.info(`Database path: ${this.dbPath}`);
  }

  /**
   * Initialize the database and create tables
   */
  async initialize(): Promise<void> {
    try {
      // Ensure directory exists and is writable
      const dir = path.dirname(this.dbPath);
      logger.debug(`Creating directory: ${dir}`);
      await fs.mkdir(dir, { recursive: true });

      // Test write permissions
      try {
        await fs.access(dir, fs.constants.W_OK);
      } catch (permError) {
        throw new Error(`No write permission for directory: ${dir}`);
      }

      // Open database connection with error handling
      this.db = await this.openDatabase();

      // Promisify database methods
      const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

      // Create tables
      await this.createTables(run);

      logger.info(`Database initialized successfully at: ${this.dbPath}`);
    } catch (error) {
      logger.error('Failed to initialize database:', error);
      throw new Error(`Database initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async openDatabase(): Promise<sqlite3.Database> {
    return new Promise((resolve, reject) => {
      const db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          logger.error(`SQLite connection error: ${err.message}`);
          reject(new Error(`Cannot open database at ${this.dbPath}: ${err.message}`));
        } else {
          logger.debug(`SQLite database opened successfully`);
          resolve(db);
        }
      });
    });
  }

  private async createTables(run: (sql: string) => Promise<any>): Promise<void> {
    // Memory nodes table
    await run(`
      CREATE TABLE IF NOT EXISTS memory_nodes (
        id TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        metadata TEXT NOT NULL,
        embedding TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    // Memory edges table
    await run(`
      CREATE TABLE IF NOT EXISTS memory_edges (
        id TEXT PRIMARY KEY,
        from_node_id TEXT NOT NULL,
        to_node_id TEXT NOT NULL,
        relationship_type TEXT NOT NULL,
        weight REAL NOT NULL,
        metadata TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (from_node_id) REFERENCES memory_nodes (id) ON DELETE CASCADE,
        FOREIGN KEY (to_node_id) REFERENCES memory_nodes (id) ON DELETE CASCADE
      )
    `);

    // Projects table
    await run(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        description TEXT,
        tags TEXT,
        metadata TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    // Create indexes for better performance
    await run(`CREATE INDEX IF NOT EXISTS idx_nodes_created_at ON memory_nodes (created_at)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_nodes_updated_at ON memory_nodes (updated_at)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_edges_from_node ON memory_edges (from_node_id)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_edges_to_node ON memory_edges (to_node_id)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_edges_type ON memory_edges (relationship_type)`);
    await run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_edges_unique ON memory_edges (from_node_id, to_node_id, relationship_type)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_projects_name ON projects (name)`);
    await run(`CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects (created_at)`);
  }

  /**
   * Save a memory node to the database
   */
  async saveNode(node: MemoryNode): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    await run(
      `INSERT OR REPLACE INTO memory_nodes
       (id, content, metadata, embedding, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      node.id,
      node.content,
      JSON.stringify(node.metadata),
      node.embedding ? JSON.stringify(node.embedding) : null,
      node.createdAt.toISOString(),
      node.updatedAt.toISOString()
    );
  }

  /**
   * Get a memory node by ID
   */
  async getNode(nodeId: string): Promise<MemoryNode | null> {
    if (!this.db) throw new Error('Database not initialized');

    const get = promisify(this.db.get.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    const row = await get(
      'SELECT * FROM memory_nodes WHERE id = ?',
      nodeId
    ) as any;

    if (!row) return null;

    return {
      id: row.id,
      content: row.content,
      metadata: JSON.parse(row.metadata),
      embedding: row.embedding ? JSON.parse(row.embedding) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  /**
   * Delete a memory node
   */
  async deleteNode(nodeId: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;
    await run('DELETE FROM memory_nodes WHERE id = ?', nodeId);
  }

  /**
   * Save a memory edge to the database
   */
  async saveEdge(edge: MemoryEdge): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    await run(
      `INSERT OR REPLACE INTO memory_edges
       (id, from_node_id, to_node_id, relationship_type, weight, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      edge.id,
      edge.fromNodeId,
      edge.toNodeId,
      edge.relationshipType,
      edge.weight,
      edge.metadata ? JSON.stringify(edge.metadata) : null,
      edge.createdAt.toISOString()
    );
  }

  /**
   * Get an edge between two nodes with specific relationship type
   */
  async getEdge(fromNodeId: string, toNodeId: string, relationshipType: RelationshipType): Promise<MemoryEdge | null> {
    if (!this.db) throw new Error('Database not initialized');

    const get = promisify(this.db.get.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    const row = await get(
      'SELECT * FROM memory_edges WHERE from_node_id = ? AND to_node_id = ? AND relationship_type = ?',
      fromNodeId, toNodeId, relationshipType
    ) as any;

    if (!row) return null;

    return this.rowToEdge(row);
  }

  /**
   * Get all edges for a specific node
   */
  async getNodeEdges(nodeId: string): Promise<MemoryEdge[]> {
    if (!this.db) throw new Error('Database not initialized');

    const all = promisify(this.db.all.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any[]>;

    const rows = await all(
      'SELECT * FROM memory_edges WHERE from_node_id = ? OR to_node_id = ?',
      nodeId, nodeId
    ) as any[];

    return rows.map(row => this.rowToEdge(row));
  }

  /**
   * Delete a memory edge
   */
  async deleteEdge(edgeId: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;
    await run('DELETE FROM memory_edges WHERE id = ?', edgeId);
  }

  private rowToEdge(row: any): MemoryEdge {
    return {
      id: row.id,
      fromNodeId: row.from_node_id,
      toNodeId: row.to_node_id,
      relationshipType: row.relationship_type as RelationshipType,
      weight: row.weight,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
      createdAt: new Date(row.created_at),
    };
  }

  /**
   * Search nodes by content or metadata
   */
  async searchNodes(query: string, limit: number = 50): Promise<MemoryNode[]> {
    if (!this.db) throw new Error('Database not initialized');

    const all = promisify(this.db.all.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any[]>;

    const rows = await all(
      `SELECT * FROM memory_nodes
       WHERE content LIKE ? OR metadata LIKE ?
       ORDER BY updated_at DESC
       LIMIT ?`,
      `%${query}%`, `%${query}%`, limit
    ) as any[];

    return rows.map(row => ({
      id: row.id,
      content: row.content,
      metadata: JSON.parse(row.metadata),
      embedding: row.embedding ? JSON.parse(row.embedding) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    }));
  }

  /**
   * Get graph statistics
   */
  async getGraphStats(): Promise<GraphStats> {
    if (!this.db) throw new Error('Database not initialized');

    const get = promisify(this.db.get.bind(this.db));
    const all = promisify(this.db.all.bind(this.db));

    // Get basic counts
    const nodeCount = await get('SELECT COUNT(*) as count FROM memory_nodes') as any;
    const edgeCount = await get('SELECT COUNT(*) as count FROM memory_edges') as any;

    // Get date range
    const dateRange = await get(
      'SELECT MIN(created_at) as earliest, MAX(created_at) as latest FROM memory_nodes'
    ) as any;

    // Calculate average connections
    const avgConnections = await get(
      `SELECT AVG(connection_count) as avg FROM (
        SELECT COUNT(*) as connection_count 
        FROM memory_edges 
        GROUP BY from_node_id
        UNION ALL
        SELECT COUNT(*) as connection_count 
        FROM memory_edges 
        GROUP BY to_node_id
      )`
    ) as any;

    return {
      totalNodes: nodeCount.count,
      totalEdges: edgeCount.count,
      averageConnections: avgConnections.avg || 0,
      topTags: [], // TODO: Implement tag extraction from metadata
      topEntities: [], // TODO: Implement entity extraction from metadata
      topTopics: [], // TODO: Implement topic extraction from metadata
      dateRange: {
        earliest: dateRange.earliest ? new Date(dateRange.earliest) : new Date(),
        latest: dateRange.latest ? new Date(dateRange.latest) : new Date(),
      },
    };
  }

  /**
   * Save a project to the database
   */
  async saveProject(project: Project): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    await run(
      `INSERT OR REPLACE INTO projects
       (id, name, description, tags, metadata, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      project.id,
      project.name,
      project.description,
      JSON.stringify(project.tags),
      JSON.stringify(project.metadata),
      project.createdAt.toISOString(),
      project.updatedAt.toISOString()
    );
  }

  /**
   * Get a project by ID
   */
  async getProject(projectId: string): Promise<Project | null> {
    if (!this.db) throw new Error('Database not initialized');

    const get = promisify(this.db.get.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;

    const row = await get(
      'SELECT * FROM projects WHERE id = ?',
      projectId
    ) as any;

    if (!row) return null;

    return this.rowToProject(row);
  }

  /**
   * Get all projects
   */
  async getAllProjects(): Promise<Project[]> {
    if (!this.db) throw new Error('Database not initialized');

    const all = promisify(this.db.all.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any[]>;

    const rows = await all(
      'SELECT * FROM projects ORDER BY created_at DESC'
    ) as any[];

    return rows.map(row => this.rowToProject(row));
  }

  /**
   * Delete a project
   */
  async deleteProject(projectId: string): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const run = promisify(this.db.run.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any>;
    await run('DELETE FROM projects WHERE id = ?', projectId);
  }

  /**
   * Get memories by project ID
   */
  async getMemoriesByProject(projectId: string, limit?: number): Promise<MemoryNode[]> {
    if (!this.db) throw new Error('Database not initialized');

    const all = promisify(this.db.all.bind(this.db)) as (sql: string, ...params: any[]) => Promise<any[]>;

    const sql = limit
      ? `SELECT * FROM memory_nodes WHERE metadata LIKE ? ORDER BY created_at DESC LIMIT ?`
      : `SELECT * FROM memory_nodes WHERE metadata LIKE ? ORDER BY created_at DESC`;

    const params = limit
      ? [`%"projectId":"${projectId}"%`, limit]
      : [`%"projectId":"${projectId}"%`];

    const rows = await all(sql, ...params) as any[];

    return rows.map(row => ({
      id: row.id,
      content: row.content,
      metadata: JSON.parse(row.metadata),
      embedding: row.embedding ? JSON.parse(row.embedding) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    }));
  }

  private rowToProject(row: any): Project {
    return {
      id: row.id,
      name: row.name,
      description: row.description || '',
      tags: JSON.parse(row.tags || '[]'),
      metadata: JSON.parse(row.metadata || '{}'),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  /**
   * Close the database connection
   */
  async close(): Promise<void> {
    if (this.db) {
      const close = promisify(this.db.close.bind(this.db));
      await close();
      this.db = null;
      logger.info('Database connection closed');
    }
  }
}
