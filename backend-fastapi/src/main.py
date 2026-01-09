import os
import logging
from pathlib import Path
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from src.api.routes import router as api_router
from src.services.websocket.websocket_server import ws_server
from src.logger import logger

# 配置
PORT = int(os.getenv('PORT', 3001))

# 创建FastAPI应用
app = FastAPI(
    title="WebSocket Mock Server",
    description="WebSocket Mock Server API",
    version="1.0.0"
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册API路由
app.include_router(api_router, prefix='/api')


# WebSocket端点
@app.websocket("/{path:path}")
async def websocket_endpoint(websocket: WebSocket, path: str):
    """WebSocket连接端点"""
    # 添加前导斜杠
    full_path = f"/{path}" if not path.startswith('/') else path
    await ws_server.handle_websocket(websocket, full_path)


# 静态文件服务（用于前端）
public_dir = Path(__file__).parent.parent / 'public'
if public_dir.exists():
    app.mount('/assets', StaticFiles(directory=public_dir / 'assets'), name='assets')

    @app.get('/')
    async def serve_index():
        """提供前端首页"""
        index_file = public_dir / 'index.html'
        if index_file.exists():
            return FileResponse(index_file)
        return {"message": "WebSocket Mock Server is running"}

    @app.get('/{full_path:path}')
    async def serve_spa(full_path: str):
        """处理单页应用路由"""
        # 如果是API或WebSocket请求，不处理
        if full_path.startswith('api/') or full_path.startswith('ws/'):
            return {"error": "Not found"}

        # 检查是否为静态文件请求
        file_path = public_dir / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)

        # 否则返回index.html（SPA路由）
        index_file = public_dir / 'index.html'
        if index_file.exists():
            return FileResponse(index_file)

        return {"error": "Not found"}
else:
    @app.get('/')
    async def root():
        """根路径"""
        return {
            "message": "WebSocket Mock Server is running",
            "api": f"http://localhost:{PORT}/api",
            "docs": f"http://localhost:{PORT}/docs"
        }


@app.on_event("startup")
async def startup_event():
    """启动事件"""
    logger.info(f"Server is running on port {PORT}")
    logger.info("WebSocket Mock Server ready")
    logger.info(f"API available at http://localhost:{PORT}/api")
    logger.info(f"API docs available at http://localhost:{PORT}/docs")


@app.on_event("shutdown")
async def shutdown_event():
    """关闭事件"""
    logger.info("Shutting down server...")
    # 关闭所有WebSocket连接
    for connection in list(ws_server.connections.values()):
        try:
            await connection.websocket.close()
        except:
            pass
    logger.info("Server stopped")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "src.main:app",
        host="0.0.0.0",
        port=PORT,
        log_level="info",
        reload=False
    )
