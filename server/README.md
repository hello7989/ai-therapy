# Backend for Project 6

## Setup

1. Copy `.env.example` to `.env` and add your NVIDIA API key.
2. Run the Mistral model Docker container as described:

```
export NGC_API_KEY=<YOUR_API_KEY>
export LOCAL_NIM_CACHE=~/.cache/nim
mkdir -p "$LOCAL_NIM_CACHE"
docker run -it --rm \
    --gpus all \
    --shm-size=16GB \
    -e NGC_API_KEY \
    -v "$LOCAL_NIM_CACHE:/opt/nim/.cache" \
    -u $(id -u) \
    -p 8000:8000 \
    nvcr.io/nim/mistralai/mistral-7b-instruct-v0.3:latest
```

3. Install dependencies and start the backend:

```
cd server
npm install
npm start
```

## API

POST `/chat`

Body:
```
{
  "message": "Your message here"
}
```

Response:
```
{
  "reply": "Model's response"
}
```
