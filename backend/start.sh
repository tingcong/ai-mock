#!/bin/bash

# WebSocket Mock Platform Start Script

echo "Starting WebSocket Mock Platform..."

# Check if node is installed
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check node version
NODE_VERSION=$(node -v | cut -d 'v' -f 2)
NODE_MAJOR=$(echo $NODE_VERSION | cut -d '.' -f 1)

if [ $NODE_MAJOR -lt 18 ]; then
    echo "Error: Node.js version 18+ is required. Current version: $NODE_VERSION"
    exit 1
fi

# Start the server
echo "Server starting on port 3001..."
echo "Access at: http://localhost:3001"
echo "Press Ctrl+C to stop the server"

node src/server.js