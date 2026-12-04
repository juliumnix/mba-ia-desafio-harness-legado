# Front: build do Vite com a URL da API desta cópia embutida (ARG), servido
# com `vite preview` na porta WEB_PORT.
FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .

ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

EXPOSE 5173
CMD ["npm", "run", "preview"]
