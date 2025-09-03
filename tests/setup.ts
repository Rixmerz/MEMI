/**
 * Test setup configuration
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.MEMI_LOG_LEVEL = 'error'; // Reduce log noise during tests

// Mock console methods to reduce test output noise
const originalConsoleError = console.error;
console.error = (...args: any[]) => {
  // Only show errors that are not expected test errors
  if (!args[0]?.includes?.('[ERROR]')) {
    originalConsoleError(...args);
  }
};

// Global test timeout
jest.setTimeout(30000);
