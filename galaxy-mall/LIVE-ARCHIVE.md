# V0.4 线上源码归档

以多人内测版 0.4.0 为基线，参照 2026-12-22 提供的线上恢复包合入代码。

## 差异

- server.js 在空库时读取 INITIAL_MEMBERS_B64，校验管理员与已有账号库，并报告静态资源就绪状态。
- assets-loader.js 校验静态文件 SHA-256，缺失时提供资源初始化页面，将通过校验的资源存入数据卷的 static 目录。
- Dockerfile.live 保留恢复包中的自包含镜像构建文件，供核对线上构建方式。
- Dockerfile 使用仓库内源码构建，并包含 assets-loader.js。它尚未作为线上部署来源。

game.js、rules.js、backup.js、package.json、许可证及 web 下 11 项资源与恢复包逐字节一致。恢复包的 static.bundle 可由 web 文件按校验清单顺序进行 Base64 编码并以点连接生成。

## 运行与数据

线上使用单实例和 /data 持久卷。首次初始化成员表通过环境变量传入，已有库不会重复导入。管理环境变量和备份由部署人员在受控位置保管。

本次仅归档程序源码。线上部署来源、环境变量、持久卷和业务数据均未修改。

## 生成资源包

在项目目录执行 python3 scripts/build-static-bundle.py > /tmp/static.bundle。生成文件需按部署流程安全保管。
