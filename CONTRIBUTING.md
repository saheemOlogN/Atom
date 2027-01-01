# Contributing to Atom

Use Node.js 24 or newer and Git. Clone the repository and install the locked dependencies.

```sh
git clone https://github.com/saheemOlogN/Atom.git
cd Atom
npm ci
npm test
node scripts/check-chroma.js
```

The tests use Node's built-in runner. The Chroma check creates a temporary local index with sample vectors. To try the assistant with your own Ollama model, run `npm start`.

Keep changes focused and use straightforward JavaScript. Add a regression test when fixing a bug. Describe the behavior you verified and any platform limitations in your pull request.

For bug reports, include your operating system, Node.js version, model name and minimal reproduction steps. Remove secrets, private source code and chat history before sharing logs.
