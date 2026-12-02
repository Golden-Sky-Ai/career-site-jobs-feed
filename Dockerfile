FROM apify/actor-node:22
COPY --chown=myuser:myuser package*.json ./
RUN npm --quiet set progress=false \
    && npm install --omit=dev --no-audit \
    && echo "Node.js version:" && node --version
COPY --chown=myuser:myuser . ./
CMD npm start --silent
