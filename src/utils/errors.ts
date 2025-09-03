/**
 * Error Handling and Validation Utilities
 * 
 * Provides comprehensive error handling, validation, and JSON-RPC error responses.
 */

import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import { ZodError } from 'zod';
import { logger } from './logger.js';

/**
 * Custom error types for MEMI
 */
export class MEMIError extends Error {
  constructor(
    message: string,
    public code: string = 'MEMI_ERROR',
    public details?: any
  ) {
    super(message);
    this.name = 'MEMIError';
  }
}

export class ValidationError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class StorageError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'STORAGE_ERROR', details);
    this.name = 'StorageError';
  }
}

export class GraphError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'GRAPH_ERROR', details);
    this.name = 'GraphError';
  }
}

export class IngestionError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'INGESTION_ERROR', details);
    this.name = 'IngestionError';
  }
}

export class RetrievalError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'RETRIEVAL_ERROR', details);
    this.name = 'RetrievalError';
  }
}

export class ReconstructionError extends MEMIError {
  constructor(message: string, details?: any) {
    super(message, 'RECONSTRUCTION_ERROR', details);
    this.name = 'ReconstructionError';
  }
}

/**
 * Error handler that converts various error types to appropriate MCP errors
 */
export function handleError(error: unknown, context: string = 'Unknown'): McpError {
  logger.error(`Error in ${context}:`, error);

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const validationDetails = error.errors.map(err => ({
      path: err.path.join('.'),
      message: err.message,
      code: err.code,
    }));

    return new McpError(
      ErrorCode.InvalidParams,
      `Validation failed: ${error.errors.map(e => e.message).join(', ')}`,
      { validationErrors: validationDetails }
    );
  }

  // Handle MEMI custom errors
  if (error instanceof MEMIError) {
    const mcpErrorCode = mapMEMIErrorToMCP(error);
    return new McpError(mcpErrorCode, error.message, error.details);
  }

  // Handle standard errors
  if (error instanceof Error) {
    // Check for specific error patterns
    if (error.message.includes('SQLITE_')) {
      return new McpError(
        ErrorCode.InternalError,
        'Database operation failed',
        { originalError: error.message }
      );
    }

    if (error.message.includes('ENOENT') || error.message.includes('file not found')) {
      return new McpError(
        ErrorCode.InvalidParams,
        'File or resource not found',
        { originalError: error.message }
      );
    }

    if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
      return new McpError(
        ErrorCode.InternalError,
        'Operation timed out',
        { originalError: error.message }
      );
    }

    if (error.message.includes('permission') || error.message.includes('EACCES')) {
      return new McpError(
        ErrorCode.InternalError,
        'Permission denied',
        { originalError: error.message }
      );
    }

    return new McpError(
      ErrorCode.InternalError,
      error.message,
      { stack: error.stack }
    );
  }

  // Handle unknown errors
  return new McpError(
    ErrorCode.InternalError,
    'An unknown error occurred',
    { error: String(error) }
  );
}

/**
 * Map MEMI error types to appropriate MCP error codes
 */
function mapMEMIErrorToMCP(error: MEMIError): ErrorCode {
  switch (error.code) {
    case 'VALIDATION_ERROR':
      return ErrorCode.InvalidParams;
    case 'STORAGE_ERROR':
      return ErrorCode.InternalError;
    case 'GRAPH_ERROR':
      return ErrorCode.InternalError;
    case 'INGESTION_ERROR':
      return ErrorCode.InternalError;
    case 'RETRIEVAL_ERROR':
      return ErrorCode.InternalError;
    case 'RECONSTRUCTION_ERROR':
      return ErrorCode.InternalError;
    default:
      return ErrorCode.InternalError;
  }
}

/**
 * Validation utilities
 */
export class Validator {
  static validateNodeId(nodeId: string): void {
    if (!nodeId || typeof nodeId !== 'string') {
      throw new ValidationError('Node ID must be a non-empty string');
    }

    if (nodeId.length < 1 || nodeId.length > 100) {
      throw new ValidationError('Node ID must be between 1 and 100 characters');
    }

    // Check for valid UUID format (basic check)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(nodeId)) {
      throw new ValidationError('Node ID must be a valid UUID');
    }
  }

  static validateContent(content: string): void {
    if (!content || typeof content !== 'string') {
      throw new ValidationError('Content must be a non-empty string');
    }

    if (content.trim().length === 0) {
      throw new ValidationError('Content cannot be empty or only whitespace');
    }

    if (content.length > 100000) {
      throw new ValidationError('Content cannot exceed 100,000 characters');
    }
  }

  static validateSource(source: string): void {
    if (!source || typeof source !== 'string') {
      throw new ValidationError('Source must be a non-empty string');
    }

    if (source.trim().length === 0) {
      throw new ValidationError('Source cannot be empty or only whitespace');
    }

    if (source.length > 500) {
      throw new ValidationError('Source cannot exceed 500 characters');
    }
  }

  static validateQuery(query: string): void {
    if (!query || typeof query !== 'string') {
      throw new ValidationError('Query must be a non-empty string');
    }

    if (query.trim().length === 0) {
      throw new ValidationError('Query cannot be empty or only whitespace');
    }

    if (query.length > 1000) {
      throw new ValidationError('Query cannot exceed 1,000 characters');
    }
  }

  static validateLimit(limit: number): void {
    if (typeof limit !== 'number' || !Number.isInteger(limit)) {
      throw new ValidationError('Limit must be an integer');
    }

    if (limit < 1 || limit > 1000) {
      throw new ValidationError('Limit must be between 1 and 1000');
    }
  }

  static validateThreshold(threshold: number): void {
    if (typeof threshold !== 'number') {
      throw new ValidationError('Threshold must be a number');
    }

    if (threshold < 0 || threshold > 1) {
      throw new ValidationError('Threshold must be between 0 and 1');
    }
  }

  static validateDepth(depth: number): void {
    if (typeof depth !== 'number' || !Number.isInteger(depth)) {
      throw new ValidationError('Depth must be an integer');
    }

    if (depth < 1 || depth > 20) {
      throw new ValidationError('Depth must be between 1 and 20');
    }
  }

  static validateTags(tags: string[]): void {
    if (!Array.isArray(tags)) {
      throw new ValidationError('Tags must be an array');
    }

    if (tags.length > 50) {
      throw new ValidationError('Cannot have more than 50 tags');
    }

    for (const tag of tags) {
      if (typeof tag !== 'string') {
        throw new ValidationError('All tags must be strings');
      }

      if (tag.length > 100) {
        throw new ValidationError('Tag cannot exceed 100 characters');
      }
    }
  }

  static validateDateRange(start?: Date, end?: Date): void {
    if (start && !(start instanceof Date) && !isValidDateString(start)) {
      throw new ValidationError('Start date must be a valid Date object or ISO string');
    }

    if (end && !(end instanceof Date) && !isValidDateString(end)) {
      throw new ValidationError('End date must be a valid Date object or ISO string');
    }

    if (start && end) {
      const startDate = start instanceof Date ? start : new Date(start);
      const endDate = end instanceof Date ? end : new Date(end);

      if (startDate >= endDate) {
        throw new ValidationError('Start date must be before end date');
      }

      // Check for reasonable date range (not more than 10 years)
      const maxRange = 10 * 365 * 24 * 60 * 60 * 1000; // 10 years in milliseconds
      if (endDate.getTime() - startDate.getTime() > maxRange) {
        throw new ValidationError('Date range cannot exceed 10 years');
      }
    }
  }
}

function isValidDateString(dateString: any): boolean {
  if (typeof dateString !== 'string') return false;
  const date = new Date(dateString);
  return !isNaN(date.getTime());
}

/**
 * Async error wrapper for better error handling in async functions
 */
export function asyncErrorHandler<T extends any[], R>(
  fn: (...args: T) => Promise<R>,
  context: string
) {
  return async (...args: T): Promise<R> => {
    try {
      return await fn(...args);
    } catch (error) {
      throw handleError(error, context);
    }
  };
}

/**
 * Retry mechanism for operations that might fail temporarily
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000,
  context: string = 'Operation'
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries) {
        logger.error(`${context} failed after ${maxRetries} attempts:`, error);
        break;
      }

      logger.warn(`${context} attempt ${attempt} failed, retrying in ${delayMs}ms:`, error);
      await new Promise(resolve => setTimeout(resolve, delayMs));
      
      // Exponential backoff
      delayMs *= 2;
    }
  }

  throw handleError(lastError, context);
}

/**
 * Circuit breaker pattern for external service calls
 */
export class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private maxFailures: number = 5,
    private resetTimeoutMs: number = 60000
  ) {}

  async execute<T>(operation: () => Promise<T>, context: string = 'Operation'): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.resetTimeoutMs) {
        this.state = 'half-open';
      } else {
        throw new MEMIError(`Circuit breaker is open for ${context}`, 'CIRCUIT_BREAKER_OPEN');
      }
    }

    try {
      const result = await operation();
      
      if (this.state === 'half-open') {
        this.reset();
      }
      
      return result;
    } catch (error) {
      this.recordFailure();
      throw handleError(error, context);
    }
  }

  private recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.maxFailures) {
      this.state = 'open';
    }
  }

  private reset(): void {
    this.failures = 0;
    this.state = 'closed';
    this.lastFailureTime = 0;
  }
}
