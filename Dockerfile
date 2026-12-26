# syntax=docker/dockerfile:1

FROM node:24-trixie-slim AS frontend
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY catalog.json documents.json /app/
COPY templates /app/templates
COPY frontend ./
RUN npm run build

FROM python:3.14-slim-trixie
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0
# Use the model list inside LiteLLM instead of downloading it at startup.
ENV LITELLM_LOCAL_MODEL_COST_MAP=True
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev
COPY catalog.json documents.json /app/
COPY backend/app ./app
COPY --from=frontend /app/frontend/out /app/frontend/out
EXPOSE 8000
HEALTHCHECK --interval=10s --start-period=10s --start-interval=1s \
    CMD ["python", "-c", "from urllib.request import ProxyHandler, build_opener; build_opener(ProxyHandler({})).open('http://127.0.0.1:8000/api/health')"]
CMD [".venv/bin/uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
