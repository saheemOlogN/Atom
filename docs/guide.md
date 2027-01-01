# Using Atom

Install Node.js 24+ and [Ollama](https://ollama.com/download). Start Ollama, then run these commands in a trusted project folder.

```sh
npm install -g atom-ollama-cli
atom
```

Use **↑** and **↓** to highlight a chat model, then press **Enter** to select it. **Esc** cancels startup or keeps the current model when switching with `/model`. Set `ATOM_MODEL` to an installed model name to change the default. Choose a model with tool support for file operations. Atom offers to open the Ollama download page if it cannot find Ollama. It can also offer to pull Qwen when there are no chat models.

Thinking appears in magenta, tools and retrieval in cyan, successful actions in green, warnings in yellow, and errors in red. Set `NO_COLOR=1` for plain text. Redirected output stays uncolored.

## Review changes

Name the project-relative file in your request. If you mention one existing text file up to 2,000 bytes, Atom can include its contents in the local model's context to save a separate read.

Atom shows a diff before writing a file. The header lists the file and the number of added and removed lines. The left gutter shows original line numbers and the right shows proposed line numbers. Green **+** lines are additions and red **−** lines are removals.

Use **↑** or **↓** to highlight **Accept change** or **Reject change**, then press **Enter**. Reject is selected initially. **Esc** also declines. If another editor changes the file while you review it, Atom stops the write. Each decision covers one action. Rejecting a later edit leaves previously accepted edits in place.

For a trusted project, choose **Accept all file changes this session** in the review menu or use `/approvals`. Atom continues showing diffs but writes files immediately. The prompt shows `[auto files]`. Choose **Review every file change** to switch back. The setting applies across chats in the same running Atom process and resets on exit.

Use `/undo` to preview and confirm reversing the latest successful Atom file write. Repeat it to step back through earlier writes in this session. Undo restores the previous file contents or removes a file Atom created. It refuses to overwrite subsequent edits. The undo stack is held in memory and clears on exit. It does not remove directories or reverse shell commands.

Shell commands always have a separate approval menu. Review the command itself because shell commands can modify files without a diff.

## Conversations

Models with names starting with `qwen3:` use structured responses by default. Each step returns one action or a streamed answer, with a limit of 2,048 generated tokens per step. If a large change hits the limit, try one file at a time or use `/think` to enable native reasoning. Other models use native tool calling. Consecutive identical actions are skipped and Atom requests a summary.

Type `/` at the beginning of a prompt to open the command list. Keep typing to filter it. Use **↑** and **↓** to select, **Enter** to run, **Tab** to complete a command before adding arguments, or **Esc** to cancel.

| Input | Action |
| --- | --- |
| `/history` | Select a chat in this folder with ↑ and ↓. Enter resumes it. Esc returns to the current chat. |
| `/resume` | Choose a chat. Use `/resume 12` to open chat 12 directly. |
| `/context` | Estimate how many recent turns fit before the next request. |
| `/context 8192` | Request an 8,192-token window for this session. |
| `/new` or `/clear` | Start fresh and keep the old conversation on disk. |
| `/model` | Choose another installed model. |
| `/think` | Toggle the request for extended reasoning. Model support varies. |
| `/approvals` | Choose individual reviews or automatic file approval for this session. |
| `/undo` | Review and reverse the most recent file write. |
| `/help` or `/exit` | Show help or leave Atom. |

Atom starts a fresh chat by default. The first completed turn gets a chat number. Resuming restores the last exchange on screen and makes earlier turns available for context. Use **Home**, **End**, **Page Up** and **Page Down** to navigate long lists. Older versions saved ungrouped exchanges, so each legacy exchange opens as a separate chat.

The default window is 4,096 tokens. Atom estimates token use from the size of the text, reserves reply space and prioritizes the current task over older exchanges. Documents and tool results can reduce the number of prior turns that fit. Actual tokenization and maximum context depend on your model. Larger windows need more memory. Use `ollama ps` to check model placement.

## Design guidance

UI prompts mentioning React, JSX, CSS, layouts or Impeccable automatically include a small set of design rules. Atom looks for `~/.agents/skills/impeccable/SKILL.md` and `reference/craft-floor.md` in that installation. The **Design · Impeccable** log means it found the rules. Otherwise it uses a built-in checklist. This loads guidance only. Browser reviews and Impeccable scripts still require separate tools.

## Learning from documentation and local skills

```sh
atom learn https://nodejs.org/api/sqlite.html
atom learn "./SKILL.md"
```

Learn imports one HTTPS page or one local UTF-8 Markdown or text file. It stores up to 40 passages of 1,200 characters each. Repeat the command to refresh it. Start a new session to load updated sources. JavaScript-rendered pages may have little readable text.

For example, write a short `SKILL.md` with a distinctive name such as “Flashcard review” and instructions for checking a deck. Run the import, start `atom`, then ask “Use Flashcard review to check the keyboard controls in main.jsx.” Look for the RAG source in the terminal. Retrieved passages are reference text shared across local projects. They do not train the model, execute scripts or automatically include linked files. Leave out secrets.

Keyword retrieval works immediately. For vector retrieval, run `ollama pull nomic-embed-text` or set `ATOM_EMBED_MODEL` to an installed embedding model's exact name. Atom starts a local Chroma server when needed and reuses the index during the session. It retrieves up to three passages per question and falls back to keyword search if the embedding model or server is unavailable.

## Other entry points

- `atom models` lists local models.
- `atom history` opens the selected transcript without starting Ollama. Redirecting its output lists chat titles.
- `atom "Explain the test setup"` asks one question.

## Storage and safety

Chats and documentation live in `~/.atom/atom.db`. Vectors live in `~/.atom/chroma`. Keep secrets out of prompts and saved pages. The Node.js SQLite experimental warning can appear on startup.

Atom can read non-hidden project files. It creates new files with `write` and updates existing files with `edit`. An edit requires one exact match. If the text occurs more than once, include a nearby line to identify the right occurrence. Noninteractive writes and shell commands are denied. Shell commands have full user permissions. Review paths, contents and commands before approving them.
