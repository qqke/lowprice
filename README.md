# Lowprice

日本本地药妆店比价。用商品名或 JAN 条码搜索，按地区比较门店的含税价格。首页、报价详情、收藏和管理员录价分别显示。

## 本地开发

安装 [Native Shell 0.8.0](https://github.com/longbridge/nsh/releases/tag/v0.8.0) 和 Node.js 24。运行下列命令。

```sh
nsh run --target web
node --test tests/*.test.mjs
nsh check
```

默认使用明确标记的演示数据。接入实际项目时，将 `LOWPRICE_SUPABASE_URL` 写入环境，再运行 `node scripts/configure.mjs`。不设置该变量时，脚本会还原演示配置。浏览器调用 Lowprice 专用 Edge Function，项目密钥保留在 Supabase。

## 数据库和管理员

生产环境使用 Supabase 的 `bing` 项目。新环境需执行 [supabase/schema.sql](supabase/schema.sql)，并部署 `supabase/functions/lowprice-api/index.ts`。函数入口允许公开调用，由数据库对录价权限做校验。表名使用 `lowprice_` 前缀。管理员写入由 Supabase Auth 和数据库 RLS 共同控制。

1. 在 Supabase Authentication 创建或邀请录价账号。
2. 使用 SQL Editor，把下列语句中的 UUID 替换为该账号的 User UID。账号需要重新登录才能取得新权限。

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
     || '{"lowprice_admin":true}'::jsonb
   where id = '00000000-0000-0000-0000-000000000000';
   ```

3. 在 `public.lowprice_stores` 填入实际门店的 `store_name` 和 `area`，再从应用的「录价」录入商品和价格。一次保存同时提交商品及报价。同一商品和门店保留最后一次记录。

旧版数据以 JAN 和门店为键，保留最新普通报价和原记录日期。线上参考价单独标识，实体门店比较以到店报价为准。新环境执行初始结构后，再按顺序执行 `supabase/migrations/` 中的增量脚本。

## GitHub Pages

工作流 `.github/workflows/pages.yml` 在 `main` 推送后构建并发布。仓库 Pages Source 使用 GitHub Actions。迁移到其他 Supabase 项目时，可在仓库 Actions Variables 中设置 `LOWPRICE_SUPABASE_URL`，然后重新运行发布工作流。

## 模块

- `App.tsx` 管理页面导航、地区和本地收藏。
- `src/browse.tsx` 负责搜索结果与门店报价详情。
- `src/record.tsx` 负责管理员登录、商品确认和价格提交。
- `src/api.ts` 访问 Supabase REST 和 Auth。 `src/model.ts` 处理 JAN 和日元校验。
