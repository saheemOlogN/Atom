# Atom

A local-first JavaScript coding assistant for the terminal. Atom connects to Ollama on your machine. It can inspect a project, propose file replacements, run commands with approval and use documentation you save.

## Get started

Install Node.js 24 or newer, Git and [Ollama](https://ollama.com/). Start Ollama and pull a local model that supports tool calls. Install Atom from the public repository with npm.

```sh
ollama pull qwen3:4b
npm install -g github:saheemOlogN/Atom
atom models
```

Open a trusted project directory and run `atom`. Type `/exit` to leave. You can also pass a single prompt.

```sh
atom "List the files and explain how to run this project"
atom "Create hello.js that prints Hello Atom and test it with node"
atom history
```

Set `ATOM_MODEL` to an exact name from `atom models` to choose a model. Otherwise Atom picks the first local model whose name doesn't contain "embed". Model quality and tool support vary. Node 24 may print an experimental SQLite warning.

## Learn from a page

```sh
atom learn https://nodejs.org/api/sqlite.html
atom "Using the saved SQLite docs, explain how to open a database"
```

Learn fetches one HTTPS page and stores up to 40 passages of 1,200 characters each. JavaScript-rendered pages may yield little text. Repeat the command to refresh a page. Saved pages are shared across workspaces.

Keyword search works immediately. For vector search, run `ollama pull nomic-embed-text` or set `ATOM_EMBED_MODEL` to an installed embedding model's exact name. When answering prompts with learned pages, Atom starts a temporary loopback Chroma server, indexes missing passages, retrieves up to three matches and stops the server. Vectors persist on disk. If native bindings or embeddings fail, Atom falls back to keywords.

## Permissions and data

- Use a dedicated, trusted project folder. File tools can read non-hidden text files automatically. Reads return up to 16,000 characters. List and search return up to 250 paths.
- Writes replace whole files. Review each preview and keep backups. Type `y` to approve once. Noninteractive writes and commands are denied.
- **Shell commands run with your full permissions.** They can access other folders, use the network or delete data. Read each command carefully. File checks are not a sandbox. Treat model output and documentation as untrusted.
- Atom sends prompts and tool results to Ollama at 127.0.0.1:11434. Use local models. Learning contacts the specified website. Commands you approve may contact other services.
- Prompts, answers and learned pages are stored unencrypted in `~/.atom/atom.db`. History shows five recent exchanges for the current directory. Chroma stores vectors in `~/.atom/chroma`. Avoid entering secrets.
- Each prompt allows up to 16 model rounds. Check generated code and test results before relying on them.

## Contribute

```sh
git clone https://github.com/saheemOlogN/Atom.git
cd Atom
npm ci
npm test
node scripts/check-chroma.js
npm start
```

The Chroma check uses temporary data and requires a supported native binding. Tests use Node's built-in test runner. Keep changes focused, add a test for new behavior and open a pull request. Please omit private code, local databases and credentials from issues and pull requests.

Licensed under [Apache 2.0](LICENSE).
