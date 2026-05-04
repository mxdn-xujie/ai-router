#!/bin/bash

echo "=== AI Router 部署脚本 ==="

if ! command -v docker &> /dev/null; then
    echo "错误: Docker 未安装"
    echo "请先安装 Docker: https://docs.docker.com/engine/install/"
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "错误: Docker Compose 未安装"
    echo "请先安装 Docker Compose: https://docs.docker.com/compose/install/"
    exit 1
fi

DOCKER_MIRROR_CONFIGURED=$(docker info 2>/dev/null | grep -c "Registry Mirrors" || true)

if [ "$DOCKER_MIRROR_CONFIGURED" -eq 0 ]; then
    echo ""
    echo "⚠️  未检测到 Docker 镜像加速器配置"
    echo "如果构建时拉取镜像失败，请配置国内镜像加速器："
    echo ""
    echo "  sudo mkdir -p /etc/docker"
    echo '  sudo tee /etc/docker/daemon.json <<EOF'
    echo '  {'
    echo '    "registry-mirrors": ['
    echo '      "https://docker.1ms.run",'
    echo '      "https://docker.xuanyuan.me"'
    echo '    ]'
    echo '  }'
    echo '  EOF'
    echo "  sudo systemctl daemon-reload"
    echo "  sudo systemctl restart docker"
    echo ""
    read -p "是否自动配置镜像加速器？(y/n): " choice
    if [ "$choice" = "y" ] || [ "$choice" = "Y" ]; then
        sudo mkdir -p /etc/docker
        sudo tee /etc/docker/daemon.json <<EOF
{
  "registry-mirrors": [
    "https://docker.1ms.run",
    "https://docker.xuanyuan.me"
  ]
}
EOF
        sudo systemctl daemon-reload
        sudo systemctl restart docker
        echo "✅ 镜像加速器已配置并重启 Docker"
    fi
fi

echo ""
echo "开始构建并启动 AI Router..."
if docker compose version &> /dev/null; then
    docker compose up -d --build
else
    docker-compose up -d --build
fi

echo ""
echo "=== 部署完成 ==="
echo "管理界面: http://localhost:3000"
echo "下游API:  http://localhost:3000/v1/chat/completions"
echo ""
echo "常用命令:"
echo "  查看日志: docker compose logs -f"
echo "  停止服务: docker compose down"
echo "  重启服务: docker compose restart"
