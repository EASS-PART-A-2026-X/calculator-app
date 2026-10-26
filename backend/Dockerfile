FROM python:3.12-slim

WORKDIR /app
COPY pyproject.toml .
RUN pip install --no-cache-dir "fastapi>=0.115.0" "paho-mqtt>=2.1.0" "uvicorn[standard]>=0.30.0" "httpx>=0.27.0" "pytest>=8.0.0" "pytest-cov>=5.0.0"
COPY main.py test_api.py ./

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
