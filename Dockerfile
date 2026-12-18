FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py game.zip ./
RUN python -m zipfile -e game.zip . && rm game.zip
USER 10001
CMD ["sh", "-c", "if [ -n \"$RAILWAY_PUBLIC_DOMAIN\" ]; then export PUBLIC_URL=https://$RAILWAY_PUBLIC_DOMAIN; fi; exec python -u server.py"]
