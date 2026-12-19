# Runtime
npm workspaces with a single lockfile, Node 24, Vite on loopback 5173 proxying /api to Fastify on 4100. See apps/api/contract.md for request and state shapes. SQLite is the local authority. Keep eligibility, authorisation, slot ownership and financial decisions on the server. Use shared pure rules where possible.
 
React renders public sections and hash-routed operational pages. TanStack Query manages server requests, Zustand owns public navigation state. The renderer is an optional lazy import. WebGL should exist only while its scene is on screen. Local fonts and models keep judging independent of third-party availability. See README for commands.
