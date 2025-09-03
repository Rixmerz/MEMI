# MEMI Usage Examples

This document provides practical examples of using the MEMI MCP server for various memory management tasks.

## Basic Memory Storage

### Storing User Preferences

```json
{
  "name": "mem-store",
  "arguments": {
    "content": "The user prefers dark mode for all applications and uses VS Code as their primary editor. They work primarily with TypeScript and React.",
    "source": "user-session-2024-01-15",
    "sourceType": "chat",
    "tags": ["preferences", "ui", "editor", "programming"],
    "metadata": {
      "session_id": "sess_123",
      "confidence": 0.9
    }
  }
}
```

### Storing Project Information

```json
{
  "name": "mem-store",
  "arguments": {
    "content": "Project ALPHA uses microservices architecture with Docker containers. The main API is built with Node.js and Express, using PostgreSQL for data persistence. The frontend is React with TypeScript.",
    "source": "project-alpha-docs",
    "sourceType": "document",
    "tags": ["project", "architecture", "microservices", "docker", "nodejs", "react"],
    "metadata": {
      "project_name": "ALPHA",
      "document_type": "architecture_overview"
    }
  }
}
```

### Storing Meeting Notes

```json
{
  "name": "mem-store",
  "arguments": {
    "content": "Team meeting on 2024-01-15: Discussed the new feature requirements for user authentication. Sarah will lead the implementation using OAuth 2.0. Target completion is end of February. Need to coordinate with the security team for review.",
    "source": "team-meeting-2024-01-15",
    "sourceType": "log",
    "tags": ["meeting", "authentication", "oauth", "security", "deadline"],
    "metadata": {
      "meeting_date": "2024-01-15",
      "attendees": ["Sarah", "John", "Mike"],
      "action_items": ["OAuth implementation", "Security review"]
    }
  }
}
```

## Memory Search Examples

### Finding User Preferences

```json
{
  "name": "mem-search",
  "arguments": {
    "query": "user interface preferences and editor settings",
    "limit": 5,
    "filters": {
      "tags": ["preferences", "ui"],
      "sourceType": ["chat"]
    }
  }
}
```

### Searching Project Information

```json
{
  "name": "mem-search",
  "arguments": {
    "query": "microservices architecture database",
    "limit": 10,
    "filters": {
      "tags": ["project", "architecture"],
      "sourceType": ["document"]
    }
  }
}
```

### Finding Recent Meetings

```json
{
  "name": "mem-search",
  "arguments": {
    "query": "team meeting authentication",
    "limit": 5,
    "filters": {
      "tags": ["meeting"],
      "dateRange": {
        "start": "2024-01-01T00:00:00Z",
        "end": "2024-01-31T23:59:59Z"
      }
    }
  }
}
```

### Advanced Search with Multiple Filters

```json
{
  "name": "mem-search",
  "arguments": {
    "query": "security implementation",
    "limit": 15,
    "threshold": 0.6,
    "filters": {
      "tags": ["security", "authentication"],
      "entities": ["OAuth", "Sarah"],
      "topics": ["security", "implementation"],
      "sourceType": ["chat", "log", "document"]
    }
  }
}
```

## Memory Reconstruction Examples

### Reconstructing Project Timeline

```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "550e8400-e29b-41d4-a716-446655440000",
    "maxNodes": 20,
    "traversalDepth": 4,
    "algorithm": "weighted_walk",
    "sortBy": "chronological",
    "includeMetadata": true
  }
}
```

### Creating Topic-Based Narrative

```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "550e8400-e29b-41d4-a716-446655440001",
    "maxNodes": 15,
    "traversalDepth": 3,
    "algorithm": "bfs",
    "sortBy": "topic_coherence",
    "includeMetadata": false
  }
}
```

### Quick Context Reconstruction

```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "550e8400-e29b-41d4-a716-446655440002",
    "maxNodes": 8,
    "traversalDepth": 2,
    "algorithm": "dfs",
    "sortBy": "relevance",
    "includeMetadata": true
  }
}
```

## Graph Operations Examples

### Getting Graph Statistics

```json
{
  "name": "mem-graph",
  "arguments": {
    "action": "stats"
  }
}
```

### Exporting Specific Memories

```json
{
  "name": "mem-graph",
  "arguments": {
    "action": "export",
    "nodeIds": [
      "550e8400-e29b-41d4-a716-446655440000",
      "550e8400-e29b-41d4-a716-446655440001",
      "550e8400-e29b-41d4-a716-446655440002"
    ],
    "format": "json"
  }
}
```

### Graph Visualization Request

```json
{
  "name": "mem-graph",
  "arguments": {
    "action": "visualize"
  }
}
```

## Workflow Examples

### Complete User Onboarding Workflow

1. **Store initial preferences:**
```json
{
  "name": "mem-store",
  "arguments": {
    "content": "New user John Doe prefers light theme, uses IntelliJ IDEA, and works with Java Spring Boot applications.",
    "source": "onboarding-john-doe",
    "sourceType": "chat",
    "tags": ["onboarding", "preferences", "new-user"]
  }
}
```

2. **Search for similar users:**
```json
{
  "name": "mem-search",
  "arguments": {
    "query": "Java Spring Boot IntelliJ preferences",
    "filters": {
      "tags": ["preferences"],
      "entities": ["Java", "Spring Boot", "IntelliJ"]
    }
  }
}
```

3. **Reconstruct onboarding context:**
```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "retrieved-from-search",
    "maxNodes": 10,
    "sortBy": "topic_coherence"
  }
}
```

### Project Knowledge Management

1. **Store project documentation:**
```json
{
  "name": "mem-store",
  "arguments": {
    "content": "Project Beta API documentation: The REST API follows OpenAPI 3.0 specification. Authentication uses JWT tokens. Rate limiting is 1000 requests per hour per API key.",
    "source": "project-beta-api-docs",
    "sourceType": "document",
    "tags": ["project-beta", "api", "documentation", "authentication", "rate-limiting"]
  }
}
```

2. **Search for related information:**
```json
{
  "name": "mem-search",
  "arguments": {
    "query": "API authentication rate limiting",
    "filters": {
      "tags": ["api", "authentication"]
    }
  }
}
```

3. **Generate comprehensive project overview:**
```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "project-node-id",
    "maxNodes": 25,
    "algorithm": "weighted_walk",
    "sortBy": "topic_coherence"
  }
}
```

## Error Handling Examples

### Handling Invalid Input

```json
{
  "name": "mem-store",
  "arguments": {
    "content": "",
    "source": "test"
  }
}
```
**Response:** Validation error - content cannot be empty

### Handling Non-existent Node

```json
{
  "name": "mem-reconstruct",
  "arguments": {
    "nodeId": "invalid-uuid-format"
  }
}
```
**Response:** Validation error - invalid UUID format

### Handling Search with No Results

```json
{
  "name": "mem-search",
  "arguments": {
    "query": "extremely specific query that matches nothing",
    "threshold": 0.99
  }
}
```
**Response:** Empty results array with success status

## Best Practices

### 1. Meaningful Sources
Always use descriptive source identifiers:
- ✅ `"user-session-2024-01-15-preferences"`
- ❌ `"source1"`

### 2. Consistent Tagging
Use consistent tag naming conventions:
- ✅ `["user-preferences", "ui-settings", "dark-mode"]`
- ❌ `["prefs", "UI", "darkmode"]`

### 3. Rich Metadata
Include relevant metadata for better searchability:
```json
{
  "metadata": {
    "confidence": 0.9,
    "session_id": "sess_123",
    "user_id": "user_456",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### 4. Appropriate Chunk Sizes
For large documents, let MEMI handle fragmentation automatically rather than pre-chunking.

### 5. Search Strategy
- Start with broad queries and narrow down with filters
- Use appropriate thresholds (0.7 for general search, 0.8+ for precise matches)
- Combine multiple search approaches for comprehensive results

### 6. Reconstruction Parameters
- Use `chronological` sorting for timeline reconstruction
- Use `topic_coherence` for thematic narratives
- Use `relevance` for context-aware reconstruction
- Adjust `maxNodes` based on desired detail level
