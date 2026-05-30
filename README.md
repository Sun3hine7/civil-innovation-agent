# Civil Innovation Agent

Civil Innovation Agent is a web-based prototype for discovering research and patent innovation points in civil engineering.

It is not a general chatbot wrapper. The backend constrains the LLM with a civil-engineering workflow covering engineering objects, mechanics, standards, construction constraints, validation plans, patentability scoring, and claim-draft suggestions.

## Features

- Civil-engineering-specific input fields
- Supports structural engineering, geotechnical engineering, bridges and tunnels, transportation infrastructure, smart construction, BIM/digital twins, green materials, and disaster resilience
- Multi-provider API support:
  - OpenAI
  - SiliconFlow
  - Other OpenAI-compatible chat-completions providers
- Structured output:
  - technical problem
  - technical method
  - technical effect
  - validation plan
  - required data
  - novelty risk
  - claim-draft skeleton
  - scoring matrix
- Local backend keeps API keys out of the browser

## Quick Start

Install Node.js 18 or newer.

Copy the example environment file:

```powershell
copy .env.example .env
```

Edit `.env` and add your API key.

For SiliconFlow:

```text
AI_PROVIDER=siliconflow
AI_BASE_URL=https://api.siliconflow.cn/v1
AI_API_KEY=your_api_key_here
AI_MODEL=deepseek-ai/DeepSeek-V4-Pro
PORT=4173
```

For OpenAI:

```text
AI_PROVIDER=openai
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=your_api_key_here
AI_MODEL=gpt-4.1
PORT=4173
```

Start the server:

```powershell
npm start
```

Or:

```powershell
node server.js
```

Open:

```text
http://127.0.0.1:4173
```

## Windows Helper Scripts

You can also double-click:

```text
start-server.bat
```

To check syntax:

```text
test-server.bat
```

## How It Differs From Direct LLM Use

Direct LLM use is open-ended conversation. This project wraps the model in a fixed civil-engineering innovation workflow:

1. Identify civil sub-discipline
2. Decompose engineering objects, mechanisms, constraints, and measurable indicators
3. Establish known prior-art and conventional-practice baselines
4. Generate candidate innovation points
5. Score novelty, inventiveness, engineering feasibility, evidence sufficiency, and claim value
6. Produce validation plans, search queries, and patent claim skeletons

## Important Notes

- Do not commit `.env`.
- Generated results are for ideation and drafting support only.
- This tool does not replace formal novelty search, patent attorney review, peer review, or engineering safety review.
- LLM output can be wrong. Always verify against papers, patents, standards, experiments, simulations, and engineering cases.

## Roadmap

- Literature and patent retrieval
- Local research-group knowledge base
- Expert feedback labels
- Export to Word/PDF
- Project history and comparison view
- Multi-user deployment guide

## Contributing

Issues and pull requests are welcome. Useful contributions include:

- Better civil-engineering prompt modules
- New scoring criteria
- Retrieval connectors
- UI improvements
- Validation examples
- English documentation

## License

MIT
