# Stage 1: Build Node.js application
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package.json and package-lock.json first to leverage Docker cache
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application code
COPY . .

# Expose the port the app runs on
EXPOSE 5000

# Command to run migrations and then start the application
# This assumes `migrate.js` is at the root of the backend directory
# and `npm start` is defined in package.json
CMD ["sh", "-c", "node migrate.js && npm start"]
