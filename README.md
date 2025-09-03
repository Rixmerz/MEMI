# 🧠 MEMI - Memory Management Interface

**Advanced Memory System for AI Agents via Model Context Protocol (MCP)**

MEMI is a sophisticated graph-based memory management system that provides AI agents with persistent, organized, and intelligent memory capabilities. Built as an MCP server, it seamlessly integrates with any MCP-compatible AI client.

## ✨ Key Features

🗂️ **Project-Based Organization** - Separate memories by project/context to avoid confusion
🔍 **Advanced Semantic Search** - Natural language queries with intelligent filtering
📝 **Complete Memory CRUD** - Create, read, update, delete, and relate memories
🏷️ **Smart Tag Management** - Organize, merge, and analyze tags across projects
📊 **Memory Analytics** - Detailed insights and timeline analysis
🔗 **Relationship Management** - Manual and automatic memory connections
🆓 **Zero-Cost Operation** - Works completely offline with TF-IDF embeddings
⚡ **Lightning Fast** - Millisecond response times with SQLite storage

## 🛠️ Available Tools (19 Total)

### 📁 **Project Management**
- `mem-project-create` - Create new project contexts
- `mem-project-list` - List all available projects
- `mem-project-switch` - Switch active project context

### 💾 **Memory Operations**
- `mem-store` - Store new memories (auto-assigns to current project)
- `mem-search` - Advanced search with filters (tags, dates, projects)
- `mem-get` - Retrieve specific memory by ID
- `mem-update` - Update memory content and metadata
- `mem-delete` - Remove memories safely
- `mem-search-similar` - Find semantically similar memories

### 🔗 **Relationship Management**
- `mem-relate` - Create manual relationships between memories
- `mem-reconstruct` - Rebuild narratives from connected memories

### 🏷️ **Tag Operations**
- `mem-tags-list` - View all tags with usage statistics
- `mem-tags-merge` - Combine similar tags
- `mem-tags-rename` - Rename tags across all memories

### 📊 **Analytics & Insights**
- `mem-analyze` - Comprehensive memory analysis
- `mem-timeline` - Generate temporal timelines
- `mem-graph` - Graph statistics and operations

## 🚀 Quick Start

### Installation

```bash
# Clone the repository
git clone https://github.com/Rixmerz/MEMI.git
cd MEMI

# Install dependencies
npm install

# Build the project
npm run build

# Test the installation
npm test
```

### Configuration

Add MEMI to your MCP client configuration:

```json
{
  "mcpServers": {
    "memi": {
      "command": "node",
      "args": ["/path/to/MEMI/dist/index.js", "--stdio"],
      "env": {
        "MEMI_DB_PATH": "~/.memi/memory.db",
        "MEMI_LOG_LEVEL": "info",
        "MEMI_EMBEDDING_PROVIDER": "tfidf"
      }
    }
  }
}
```

## 💡 Usage Examples

### Basic Workflow

```javascript
// 1. Create a project
mem-project-create {
  "name": "my-web-app",
  "description": "E-commerce web application",
  "tags": ["web", "ecommerce", "react"]
}

// 2. Switch to the project
mem-project-switch {
  "projectName": "my-web-app"
}

// 3. Store memories
mem-store {
  "content": "User authentication implemented with JWT tokens and refresh token rotation",
  "source": "development-notes",
  "tags": ["auth", "jwt", "security"]
}

// 4. Search memories
mem-search {
  "query": "authentication security",
  "filters": {
    "tags": ["auth"],
    "sourceType": ["document"]
  }
}

// 5. Analyze project
mem-analyze {
  "type": "project"
}
```

## 🎯 Benefits

### For AI Agents
- **Persistent Context** - Remember conversations and learnings across sessions
- **Organized Knowledge** - Separate different projects and contexts
- **Smart Retrieval** - Find relevant information quickly with semantic search
- **Relationship Awareness** - Understand connections between different pieces of information

### For Developers
- **Zero Setup** - Works out of the box with no API keys required
- **Privacy First** - All data stored locally, no external services
- **Extensible** - Easy to add new embedding providers and features
- **Production Ready** - Robust error handling and comprehensive testing

### For Teams
- **Project Isolation** - Keep different projects' memories separate
- **Collaborative** - Share memory databases across team members
- **Analytics** - Understand knowledge patterns and gaps
- **Maintenance** - Built-in tools for cleaning and organizing memories

## 🔧 Configuration Options

### Environment Variables

- `MEMI_DB_PATH` - Database file location (default: `./memi_memory.db`)
- `MEMI_LOG_LEVEL` - Logging level: `error`, `warn`, `info`, `debug`
- `MEMI_EMBEDDING_PROVIDER` - Embedding provider: `tfidf`, `openai`
- `OPENAI_API_KEY` - Required only if using OpenAI embeddings

### Embedding Providers

**TF-IDF (Default - Free)**
- No API key required
- Works completely offline
- Good for most use cases
- Fast and lightweight

**OpenAI (Premium)**
- Requires OpenAI API key
- Higher quality embeddings
- Better semantic understanding
- Costs per API call

## 📊 Architecture

MEMI uses a graph-based architecture where:

- **Memories** are stored as nodes with rich metadata
- **Relationships** connect related memories automatically and manually
- **Projects** provide organizational boundaries
- **Tags** enable flexible categorization
- **Embeddings** power semantic search capabilities

## 🤝 Contributing

We welcome contributions! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

Only maintainers can push directly to main branch.

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

## 🆘 Support

- 📖 [Documentation](https://github.com/Rixmerz/MEMI/wiki)
- 🐛 [Issue Tracker](https://github.com/Rixmerz/MEMI/issues)
- 💬 [Discussions](https://github.com/Rixmerz/MEMI/discussions)

---

**Built with ❤️ for the AI community**