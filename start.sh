#!/bin/bash
set -e

echo "🧠 启动知识图谱系统..."

# Check .env
if [ ! -f backend/.env ]; then
  if [ -f backend/.env.example ]; then
    cp backend/.env.example backend/.env
    echo "⚠️  请在 backend/.env 中填写 ANTHROPIC_API_KEY"
    exit 1
  fi
fi

# Install backend deps
echo "📦 安装后端依赖..."
cd backend
python3 -m pip install -r requirements.txt -q

# Start backend in background
echo "🚀 启动后端 (port 8000)..."
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

cd ../frontend

# Install frontend deps if needed
if [ ! -d node_modules ]; then
  echo "📦 安装前端依赖..."
  npm install
fi

echo "🌐 启动前端 (port 5173)..."
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ 系统已启动:"
echo "   前端: http://localhost:5173"
echo "   后端: http://localhost:8000"
echo "   API文档: http://localhost:8000/docs"
echo ""
echo "按 Ctrl+C 停止..."

cleanup() {
  echo "\n⏹ 停止服务..."
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
  exit 0
}
trap cleanup SIGINT SIGTERM

wait
