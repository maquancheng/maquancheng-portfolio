# Render 长期部署

当前正式服务：<https://maquancheng-portfolio.onrender.com>

## 推荐方案：固定服务 + 持久化磁盘

使用 `render-persistent.yaml`（部署前将它改名为 `render.yaml`）。该方案适合长期运行，并能保留管理台后续上传的文件。

- 平台：Render Web Service
- 区域：Singapore
- 服务名：`maquancheng-portfolio`
- 固定平台网址：部署后由 Render 分配
- 健康检查：`/health`
- 持久化目录：`/var/data`
- 磁盘：1 GB
- 管理密码：部署时自动生成，需在 Render 环境变量页面查看或更换

Render 的持久化磁盘需要付费实例。

## 当前默认：免费固定网址

项目根目录中的 `render.yaml` 默认采用免费实例。当前已经放入代码目录的项目、视频和简历会持续存在；管理台新上传的内容可能在重启或重新部署后丢失。免费服务空闲时可能休眠，首次打开需要等待启动。

## 部署步骤

1. 将本目录上传到一个 GitHub 仓库。
2. 登录 Render，选择 `New > Blueprint`。
3. 连接该 GitHub 仓库。
4. Render 会读取 `render.yaml` 创建服务、环境变量和磁盘。
5. 部署完成后打开分配的 `https://...onrender.com` 地址。
6. 用最终网址重新生成二维码。

## 自定义域名

如果已有域名，在 Render 服务的 `Settings > Custom Domains` 中添加域名，然后按 Render 提示在域名服务商处添加 DNS 记录并验证。Render 会自动签发和续期 HTTPS 证书。

若没有域名，可以长期使用 Render 分配的固定 `onrender.com` 地址；之后购买域名再绑定，不影响网站内容。

## 私有可视化编辑器

- 地址：`https://maquancheng-portfolio.onrender.com/editor.html`
- 浏览器会询问用户名和密码；用户名可填写 `admin`，密码使用 Render 环境变量 `ADMIN_PASSWORD`。
- 编辑器支持文字内容、字体、字号、字重、颜色、对齐、斜体、下划线、字间距和行距，并可切换桌面 / 手机预览。
- 保存接口由服务器密码校验，公开页面没有修改权限。
- 免费服务的运行文件系统不是永久磁盘；重新部署或实例重建前应在编辑器中“导出配置”。需要长期自动保存时，应升级到 `render-persistent.yaml` 中的持久化磁盘方案。

## 上线检查

- 首页、项目案例、视频、简历均返回 200。
- `/admin.html` 未授权时返回 401。
- `/editor.html` 和 `/api/site-settings` 未授权时返回 401。
- `/health` 返回 `{ "status": "ok" }`。
- 自定义域名强制使用 HTTPS。
- 使用最终域名生成二维码，不能继续使用临时 `trycloudflare.com` 地址。
