# Atom

**A local coding assistant for developers who want to understand and change a project with their own models.**

Atom works in the folder you open. It uses [Ollama](https://ollama.com/) to answer questions about the code, propose changes across files and check its work. You choose the model. Atom asks before writing files by default and always asks before running shell commands.

[Getting started](docs/guide.md) · [How context works](src/context.js) · [Contributing](CONTRIBUTING.md) · [Apache 2.0](LICENSE)

## A project you can return to

Imagine a shopping cart that loses its contents after a refresh. You can ask Atom to trace the cart from the checkout screen back to storage. It can search the project, read the relevant files and explain where the state disappears.

When you ask for a fix, Atom can propose a file update and a regression test. A color-coded diff shows exactly which lines would change. You can accept or reject each file and decide whether to run the test. Come back tomorrow and choose the conversation from that project's saved chats.

## How it works

| Component | Role |
| --- | --- |
| [Agent](src/agent.js) | Sends the task to a local model and feeds tool results back into the conversation. |
| [Workspace tools](src/tools.js) | List, search and read project files. Request approval for changes and shell commands. |
| [Conversation memory](src/storage.js) | Saves chats by working directory in SQLite. A configurable context window keeps recent exchanges together. |
| [Atom Learn](src/rag) | Retrieves passages from saved documentation using keyword search or local embeddings with ChromaDB. |

Atom is written in JavaScript. It can work on projects in other languages when the model understands the code and the required development tools are installed.

## Try Atom

You'll need Node.js 24 or newer and Ollama. Install [Atom from npm](https://www.npmjs.com/package/atom-ollama-cli) with `npm install -g atom-ollama-cli`. Open a trusted project folder and run `atom` to choose a local model. To try the latest source with Git, use `npm install -g github:saheemOlogN/Atom`.

A useful first question is *“Where does this application start, and how does a request reach the database?”*

Type `/` to browse commands. The [user guide](docs/guide.md) covers model selection, file approvals, undo, chat history, context size and learning from documentation.

For local `qwen3:` models, Atom defaults to structured responses for faster answers and tool selection. Use `/think` to switch to native reasoning. Atom checks JavaScript, JSX and TypeScript syntax before offering a write. Review the logic and run your project's tests to verify behavior.

## Privacy and permissions

Atom stores chats and learned pages unencrypted on your machine. Chats are scoped to a working directory. Learned documentation is shared across projects. Fetching a page contacts its website.

File reads happen automatically. **Approved shell commands run with your user permissions** and can access other folders or the network. Review every proposed command and file replacement, and keep backups. Model responses can be wrong, so check the resulting changes and test output.

## Open source

Atom is available under the [Apache 2.0 license](LICENSE). Bug reports with reproducible examples, tests for different local models and improvements to the developer experience are welcome. See the [contribution guide](CONTRIBUTING.md).
