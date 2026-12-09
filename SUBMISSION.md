# General Machines: Founding Team Engineer, Generalist

Aditya Shingote

## 1. Live link

https://edifice-orpin.vercel.app

## 2. Repo

https://github.com/addy-codes1/Edifice

## 3. One-pager

### 3.1 What I understood

Developers can't tell what can and can't be built without the help of architects. The bigger problem is the ease of doing it: the dependency on others.

It saves time and money before buying land.

### 3.2 What I did, and why

I picked ย.10-8 because it's a condo zone and its roads vary.

I worked in this order: research, rubric, spec, plan, build, deploy.

I started by understanding the problem itself, using a first-principles thinking skill I created and use regularly. Its framework sets out what the problem is, why it is a problem and how it plays out, without getting into the complexity. I applied first principles to understanding the problem, not only to solving it: I broke it down into components that are easier to understand and address.

### 3.3 Technical decisions, and why

Stack: CesiumJS, because it has Google 3D tiles and plot clipping built in.

Allowed space: each floor is the plot minus setbacks for each kind of edge (road, neighbour, canal). The height-vs-road rule is measured from the road centreline, so it stays correct on bent roads. Distances are true distances, so odd and concave plots are exact. Each rule's removed area is recorded, so every floor names what limited it.

Site data: a snapshot of the BMA's city GIS (the official zone, road register widths, 15,489 buildings) and Google's Photorealistic 3D city with the plot cut out. BMA buildings are the fallback when Google fails. Road width is never estimated: it comes from the register, a survey, or "not sure", which shows both results.

Smoothness: the engine is one pure function, recomputed at most once per frame, with caching so changing one design doesn't recompute the other. Measured: changing a control on a 35-storey tower takes under 30 ms; the first evaluation of a new plot takes 20 to 190 ms.

Checks: 96 unit tests, including 200 random plots, and 30 end-to-end tests, also run against the live site.

### 3.4 What's still wrong, and what I'd do next

Still wrong: soi widths in the city register are paved widths, so they need a survey. The fire-lane ruling (a paved lane doesn't count as green) shrinks towers a lot. Lanes missing from the register aren't detected.

Next: get official rulings from the BMA on the fire lane and road widths, and use survey or district road-width data.

## 4. Transcripts

What the AI missed: it said no road in ย.10-8 reaches 30 m. Caught by checking real map data: the BMA road register lists Sukhumvit at 31 m. It also proposed estimating road width from the gaps between buildings. Tested against the register, it was off by 3.7 m on average, so road-width estimates never decide a legal yes or no.

- Session 1, 7 Dec 2026 17:59 UTC to 8 Dec 16:40 UTC: connecting to the hiring MCP server, starting the assignment, research and planning. https://github.com/addy-codes1/Edifice/blob/eaa039b70056e1ef9dc59b0af758088d206baf9d/transcripts/session-1-research-and-planning.jsonl (access key redacted; see https://github.com/addy-codes1/Edifice/blob/eaa039b70056e1ef9dc59b0af758088d206baf9d/transcripts/README.md)

## 5. My setup

### 5.1 Tools, models and agents I use day to day, and for what

Claude Code and the Claude app, Codex and Copilot.

### 5.2 How I run them (parallel sessions, rules files, skills, MCP servers, automations)

A custom-built skill aligned with how I think and how I develop an initial understanding of any problem or concept (first principles).

### 5.3 Rough monthly token or money spend

$500+ a month.

### 5.4 Most ambitious thing built mostly with AI, and where the AI broke

This project, Edifice (https://edifice-orpin.vercel.app). It is the most ambitious thing I've built mostly with AI, in a domain I had no idea about: the real estate business, and an end user who in this case is a developer.

Where the AI broke: it added a lot of unnecessary constraints while building this project. The interaction with the tool was not very user friendly, despite prompting the AI to solve for that. It created information overload for the end user and so made the user experience worse. It could have been better.

### 5.5 How I get up to speed on an unfamiliar codebase or domain

I always use the first-principles thinking skill I created for myself. That is how I break down any problem, whatever it may be, to develop a thorough and simple understanding and form a mental model.

### 5.6 Experience with 3D, vision, diffusion, local or open-source models

I've fine-tuned a small language model. My current research is on motion diffusion models. I haven't worked on vision or 3D projects that have real users, or made an open-source contribution there as software or a research article.

## 6. My best project

## 7. About me

I'm Aditya. I'm an Associate Product Manager at Pine Labs, where I build AI agents: I sit with merchants in product discovery calls to find the work worth automating, propose the agent, code it, and then own the evals, monitoring and tracing that decide whether it holds up in production. I'm also working on agentic commerce initiatives at Pine Labs on the product side.

On the research side, I co-authored RADIANT, a paper on why retrieval-augmented language models still get things wrong when the retrieved context is correct. It defines a measure for the ways a model drifts from its own context (dropping entities, inventing new ones, or keeping the name and changing the facts around it) and uses that measure to train the model to stay closer to what it was given. I'm currently working on motion diffusion: generating humanoid motion from text in Indian languages.

- Résumé:
- LinkedIn: https://www.linkedin.com/in/adityashingote
- GitHub: https://github.com/addy-codes1
- RADIANT (arXiv): https://arxiv.org/abs/2507.02949
