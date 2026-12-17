# DOCRag

A MERN stack RAG application. Upload PDFs, sign in with Google, chat with your documents.

## Testing

### Server tests
```bash
cd server && npm install && npm test
```

### Client tests
```bash
cd client && npm install && npm test
```

## Setup

### Pinecone index (required before first upload)

Create a serverless index in the Pinecone console:

- **Name:** `docrag` (or set `PINECONE_INDEX_NAME` in `server/.env` to match)
- **Dimension:** `768`
- **Metric:** `cosine`

The dimension must be exactly 768 because the app embeds with Gemini `text-embedding-004`, which outputs 768-dimensional vectors. Upserts fail on an index created with any other dimension, and Pinecone cannot change an index's dimension after creation — recreate the index if yours differs.

### Google OAuth setup

1. Go to https://console.cloud.google.com/ and create a project.
2. APIs & Services → OAuth consent screen → External, add your email as a test user.
3. APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
4. Add authorized redirect URI: `http://localhost:5000/api/v1/auth/google/callback` (use your deployed server URL in production).
5. Copy the client ID and secret into `server/.env`.

### Server
1. `cd server && npm install`
2. Copy `.env.example` to `.env` and fill in your keys
3. `npm run dev`

### Client
1. `cd client && npm install`
2. Copy `.env.example` to `.env`
3. `npm run dev`

## Docker

### Run locally with Docker Compose

1. Fill in all required environment variables in `server/.env` (docker-compose reads it directly).
2. Run everything:
   ```bash
   docker-compose up --build
   ```
3. The client is available at http://localhost:5173 and the API at http://localhost:5000.

### Deploy server to Render (Docker deploy)

1. Push your code to GitHub.
2. In Render, create a new **Web Service** and choose **Docker** as the environment.
3. Set the root directory to `server/` and the Dockerfile path to `server/Dockerfile`.
4. Add all environment variables from `server/.env.example` in the Render dashboard.
5. Render will build and deploy the server image automatically on each push.

### Deploy client to any container host

1. Build the client image: `docker build -t docrag-client ./client`
2. Push to your container registry: `docker push <registry>/docrag-client`
3. Deploy the image on any container host (Render, Railway, Fly.io, etc.).
4. Set the `VITE_API_URL` build argument or environment variable to your deployed server URL.
   > Note: `VITE_API_URL` is baked in at build time by Vite. Pass it as a build arg in your Dockerfile or update `client/.env` before building.
