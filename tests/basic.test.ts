/**
 * Basic tests for MEMI MCP Server
 * 
 * These tests verify core functionality without requiring external dependencies.
 */

import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { MemoryStorage } from '../src/storage/persistence.js';
import { MemoryGraph } from '../src/core/graph.js';
import { MemoryIngestion } from '../src/core/ingestion.js';
import { MemoryRetrieval } from '../src/core/retrieval.js';
import { MemoryReconstruction } from '../src/core/reconstruction.js';
import { Validator, ValidationError } from '../src/utils/errors.js';
import fs from 'fs/promises';
import path from 'path';

describe('MEMI Core Functionality', () => {
  let storage: MemoryStorage;
  let graph: MemoryGraph;
  let ingestion: MemoryIngestion;
  let retrieval: MemoryRetrieval;
  let reconstruction: MemoryReconstruction;
  const testDbPath = './test_memory.db';

  beforeEach(async () => {
    // Clean up any existing test database
    try {
      await fs.unlink(testDbPath);
    } catch (error) {
      // File doesn't exist, that's fine
    }

    // Initialize components
    storage = new MemoryStorage(testDbPath);
    await storage.initialize();
    
    graph = new MemoryGraph(storage);
    ingestion = new MemoryIngestion(graph);
    retrieval = new MemoryRetrieval(graph);
    reconstruction = new MemoryReconstruction(graph);
  });

  afterEach(async () => {
    await storage.close();
    
    // Clean up test database
    try {
      await fs.unlink(testDbPath);
    } catch (error) {
      // File doesn't exist, that's fine
    }
  });

  describe('MemoryStorage', () => {
    test('should initialize database successfully', async () => {
      expect(storage).toBeDefined();
      
      // Check if database file was created
      const stats = await fs.stat(testDbPath);
      expect(stats.isFile()).toBe(true);
    });

    test('should create and retrieve memory nodes', async () => {
      const node = await graph.createNode(
        'Test memory content',
        {
          source: 'test',
          sourceType: 'manual',
          tags: ['test'],
          entities: [],
          topics: ['testing'],
        }
      );

      expect(node.id).toBeDefined();
      expect(node.content).toBe('Test memory content');

      const retrieved = await graph.getNode(node.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.content).toBe('Test memory content');
    });

    test('should create and retrieve memory edges', async () => {
      const node1 = await graph.createNode('First node', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      const node2 = await graph.createNode('Second node', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      const edge = await graph.createEdge(
        node1.id,
        node2.id,
        'references',
        0.8
      );

      expect(edge).toBeDefined();
      expect(edge?.fromNodeId).toBe(node1.id);
      expect(edge?.toNodeId).toBe(node2.id);
      expect(edge?.relationshipType).toBe('references');
      expect(edge?.weight).toBe(0.8);
    });
  });

  describe('MemoryIngestion', () => {
    test('should ingest text and create memory fragments', async () => {
      const content = 'This is a test document. It contains multiple sentences. Each sentence should be processed correctly.';
      
      const result = await ingestion.ingestText(
        content,
        'test-document',
        'document',
        { tags: ['test', 'document'] }
      );

      expect(result.fragmentsCreated).toBeGreaterThan(0);
      expect(result.nodeId).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
    });

    test('should handle empty content gracefully', async () => {
      await expect(
        ingestion.ingestText('', 'test', 'manual')
      ).rejects.toThrow();
    });
  });

  describe('MemoryRetrieval', () => {
    test('should search for memories', async () => {
      // First, ingest some test content
      await ingestion.ingestText(
        'The user prefers dark mode for their IDE',
        'user-preferences',
        'chat',
        { tags: ['preferences', 'ui'] }
      );

      await ingestion.ingestText(
        'TypeScript is the preferred programming language',
        'user-preferences',
        'chat',
        { tags: ['preferences', 'programming'] }
      );

      // Search for memories
      const results = await retrieval.search({
        text: 'user preferences',
        limit: 10,
      });

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].node.content).toBeDefined();
      expect(results[0].score).toBeGreaterThan(0);
    });

    test('should apply filters correctly', async () => {
      await ingestion.ingestText(
        'Test content with specific tag',
        'test-source',
        'manual',
        { tags: ['specific-tag'] }
      );

      const results = await retrieval.search({
        text: 'test',
        filters: {
          tags: ['specific-tag'],
        },
      });

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].node.metadata.tags).toContain('specific-tag');
    });
  });

  describe('MemoryReconstruction', () => {
    test('should reconstruct narrative from memory fragments', async () => {
      // Ingest related content
      const result = await ingestion.ingestText(
        'First part of the story. Then something happened. Finally, it concluded.',
        'story',
        'document'
      );

      // Reconstruct from the first node
      const reconstruction = await reconstruction.reconstruct(result.nodeId, {
        maxNodes: 5,
        algorithm: 'bfs',
      });

      expect(reconstruction.narrative).toBeDefined();
      expect(reconstruction.nodes.length).toBeGreaterThan(0);
      expect(reconstruction.metadata.coherenceScore).toBeGreaterThanOrEqual(0);
      expect(reconstruction.metadata.coherenceScore).toBeLessThanOrEqual(1);
    });
  });

  describe('Validation', () => {
    test('should validate node IDs correctly', () => {
      expect(() => Validator.validateNodeId('550e8400-e29b-41d4-a716-446655440000')).not.toThrow();
      expect(() => Validator.validateNodeId('')).toThrow(ValidationError);
      expect(() => Validator.validateNodeId('invalid-uuid')).toThrow(ValidationError);
    });

    test('should validate content correctly', () => {
      expect(() => Validator.validateContent('Valid content')).not.toThrow();
      expect(() => Validator.validateContent('')).toThrow(ValidationError);
      expect(() => Validator.validateContent('   ')).toThrow(ValidationError);
    });

    test('should validate limits correctly', () => {
      expect(() => Validator.validateLimit(10)).not.toThrow();
      expect(() => Validator.validateLimit(0)).toThrow(ValidationError);
      expect(() => Validator.validateLimit(1001)).toThrow(ValidationError);
      expect(() => Validator.validateLimit(1.5)).toThrow(ValidationError);
    });

    test('should validate thresholds correctly', () => {
      expect(() => Validator.validateThreshold(0.5)).not.toThrow();
      expect(() => Validator.validateThreshold(0)).not.toThrow();
      expect(() => Validator.validateThreshold(1)).not.toThrow();
      expect(() => Validator.validateThreshold(-0.1)).toThrow(ValidationError);
      expect(() => Validator.validateThreshold(1.1)).toThrow(ValidationError);
    });

    test('should validate tags correctly', () => {
      expect(() => Validator.validateTags(['tag1', 'tag2'])).not.toThrow();
      expect(() => Validator.validateTags([])).not.toThrow();
      expect(() => Validator.validateTags(['a'.repeat(101)])).toThrow(ValidationError);
      expect(() => Validator.validateTags(new Array(51).fill('tag'))).toThrow(ValidationError);
    });

    test('should validate date ranges correctly', () => {
      const start = new Date('2023-01-01');
      const end = new Date('2023-12-31');
      
      expect(() => Validator.validateDateRange(start, end)).not.toThrow();
      expect(() => Validator.validateDateRange(end, start)).toThrow(ValidationError);
    });
  });

  describe('Graph Operations', () => {
    test('should get graph statistics', async () => {
      // Add some test data
      await ingestion.ingestText('Test content 1', 'source1', 'manual');
      await ingestion.ingestText('Test content 2', 'source2', 'manual');

      const stats = await graph.getStats();
      
      expect(stats.totalNodes).toBeGreaterThan(0);
      expect(stats.totalEdges).toBeGreaterThanOrEqual(0);
      expect(stats.averageConnections).toBeGreaterThanOrEqual(0);
      expect(stats.dateRange.earliest).toBeInstanceOf(Date);
      expect(stats.dateRange.latest).toBeInstanceOf(Date);
    });

    test('should find neighbors correctly', async () => {
      const node1 = await graph.createNode('Node 1', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      const node2 = await graph.createNode('Node 2', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      await graph.createEdge(node1.id, node2.id, 'references');

      const neighbors = await graph.getNeighbors(node1.id, 1);
      expect(neighbors.length).toBe(1);
      expect(neighbors[0].id).toBe(node2.id);
    });

    test('should export subgraph correctly', async () => {
      const node1 = await graph.createNode('Node 1', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      const node2 = await graph.createNode('Node 2', {
        source: 'test',
        sourceType: 'manual',
        tags: [],
        entities: [],
        topics: [],
      });

      await graph.createEdge(node1.id, node2.id, 'references');

      const subgraph = await graph.exportSubgraph([node1.id, node2.id]);
      
      expect(subgraph.nodes.length).toBe(2);
      expect(subgraph.edges.length).toBe(1);
      expect(subgraph.nodes.map(n => n.id)).toContain(node1.id);
      expect(subgraph.nodes.map(n => n.id)).toContain(node2.id);
    });
  });
});
