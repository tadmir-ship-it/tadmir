FROM node:22-alpine
WORKDIR /app/frontend
# npm ci installs the versions in package-lock.json for reproducible builds.
# After npm install <package>, commit both package.json and package-lock.json.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . ./
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
