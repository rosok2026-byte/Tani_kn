#!/bin/bash
# AgroPOS — Start semua server sekaligus

echo "🌱 Starting AgroPOS..."
echo ""

# Kill port yang mungkin sudah dipakai
kill $(lsof -ti:3000) 2>/dev/null
kill $(lsof -ti:4000) 2>/dev/null
sleep 1

# Jalankan API server
echo "📦 Starting API + Database server (port 4000)..."
node --experimental-wasm-stack-switching server/api.mjs > server/api.log 2>&1 &
API_PID=$!

# Tunggu API siap
echo "⏳ Waiting for database to initialize..."
for i in $(seq 1 30); do
  if curl -s http://localhost:4000/health > /dev/null 2>&1; then
    echo "✅ API server ready"
    break
  fi
  sleep 1
done

# Jalankan Next.js
echo "🚀 Starting Next.js (port 3000)..."
npm run dev &
NEXT_PID=$!

echo ""
echo "════════════════════════════════════"
echo "✅ AgroPOS is running!"
echo ""
echo "   Web App : http://localhost:3000"
echo "   API     : http://localhost:4000"
echo ""
echo "   Login   : owner@agropos.id"
echo "   Password: admin123"
echo ""
echo "   Ctrl+C to stop all servers"
echo "════════════════════════════════════"

# Tunggu kedua proses
wait $API_PID $NEXT_PID
