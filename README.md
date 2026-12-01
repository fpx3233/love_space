# 恋爱小窝 · Cloudflare 版部署说明

这个目录就是可以直接推到 GitHub 的完整项目：

```
cloudflare/
├─ public/index.html            网站本体（单文件）
├─ functions/
│  ├─ _lib.js                   会话签名、鉴权、JSON 工具
│  └─ api/
│     ├─ login.js               密码校验（服务端）
│     ├─ state.js               读写整份数据（D1）
│     └─ img.js                 图片上传 / 读取 / 删除（R2）
├─ schema.sql                   D1 建表语句
├─ wrangler.toml                Pages 配置 / 本地调试绑定
└─ README.md
```

数据流：文字记录（纪念日、相册信息、札记、评论、清单、头像 id）存 **D1**；
照片和头像文件存 **R2**，页面通过 `/api/img?id=xxx` 读取。
两个人在任意设备打开、用同一个密码登录，看到的都是同一份数据。

---

## 一、创建 Cloudflare 资源

1. 登录 Cloudflare 控制台 → **Workers & Pages → D1 SQL Database → Create**，名字填 `love-space`。
2. 进入这个数据库的 **Console**，把 `schema.sql` 的内容整段粘进去执行。
3. 左侧 **R2 Object Storage → Create bucket**，名字填 `love-space-media`（R2 需要在账号里先开通，免费额度 10GB）。

## 二、推到 GitHub

1. 在 GitHub 新建一个仓库（建议 Private），把 `cloudflare/` 里的**内容**（不是这个文件夹本身）放到仓库根目录。
2. 本地执行：

```bash
git init
git add .
git commit -m "love space on cloudflare"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

## 三、Cloudflare Pages 连接仓库

1. **Workers & Pages → Create → Pages → Connect to Git**，授权 GitHub，选中这个仓库。
2. 构建设置：
   - Framework preset：**None**
   - Build command：**留空**
   - Build output directory：**`public`**
3. **Save and Deploy**，几十秒后得到 `https://<项目名>.pages.dev`。

## 四、绑定数据库、存储和密码

进入这个 Pages 项目 → **Settings**：

1. **Bindings → Add → D1 database**：Variable name 填 `DB`，选择 `love-space`。
2. **Bindings → Add → R2 bucket**：Variable name 填 `BUCKET`，选择 `love-space-media`。
3. **Environment variables**（Production 和 Preview 都加）：
   - `APP_PASSWORD` = `5201314`（想改密码改这里）
   - `SESSION_SECRET` = 随便一串长随机字符（用于签名登录 cookie）
4. 回到 **Deployments**，对最新一次部署点 **Retry deployment**，让绑定生效。

> `wrangler.toml` 默认只写了构建输出目录；D1 / R2 绑定以控制台为准。
> 需要 `wrangler pages dev` 本地调试时，再把文件末尾注释的两段打开并填上真实 ID。

## 五、第一次使用与迁移

1. 打开 `https://<项目名>.pages.dev`，选择身份 → 输入密码。
2. **先在有旧数据的设备上登录**：如果云端还是空的，页面会把本机记录推到 D1 作为初始数据，
   并自动把 IndexedDB 里的旧照片逐张上传到 R2（会提示进度）。
3. 另一台设备再登录，就会从 D1 拉取同一份记录，照片从 R2 读取。
4. 如果云端已经有数据、而本机也有旧数据，以云端为准；本机旧数据会备份到
   `localStorage` 的 `love_space_state_v1_backup`。
5. 迁移前建议在旧站里把重要照片保存一份原图，避免压缩版丢失细节。

## 六、以后每次修改

1. 改 `public/index.html`（或接口文件）。
2. `git add . && git commit -m "update" && git push`。
3. Pages 自动重新构建，**域名不变**，D1 和 R2 里的数据不受影响。
4. 不要换项目名、不要换自定义域名，否则浏览器里缓存的本地数据会找不到。

## 七、注意事项

- **并发写入**：两端同时编辑时是"后保存覆盖先保存"，页面保存有 350ms 防抖。两个人同时改同一条札记可能丢一边的修改，日常使用问题不大。
- **图片走函数**：每张图都经过 `/api/img` 读取，会消耗 Workers 请求数；免费额度日常够用。想省额度可以后续换成 R2 自定义域名直连。
- **登录会话**：密码校验在服务端，登录后写入 HttpOnly cookie，关掉浏览器即失效，下次打开重新输密码。
- **备份**：整份数据就是 D1 里 `doc` 表 `id='main'` 那一行 JSON，照片在 R2 的 `img/` 前缀下。可以用
  `npx wrangler d1 execute love-space --remote --command "SELECT json FROM doc WHERE id='main'"` 导出。
- **本地调试**（可选）：
  ```bash
  npx wrangler d1 execute love-space --local --file=./schema.sql
  npx wrangler pages dev public
  ```
  本地绑定的 D1/R2 需要 `wrangler.toml` 里的 database_id 已填写正确。
