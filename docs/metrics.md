# 仓库统计 · Repository statistics

GitHub Actions 按 UTC 每天 03:17（北京时间 11:17）运行，也可从 Actions 的 **Daily repository statistics** 手动触发。工作流位于默认分支，仅统计输出保存在 `metrics` 分支。图表展示自第一次成功采样起的数据。发布前没有估算点。

The daily workflow reads the official repository and paginated Release/asset endpoints. Stars and Forks use `stargazers_count` and `forks_count`. Downloads sum each uploaded `cyberloafing-X.Y.Z-windows-x64-setup.exe` and `.zip` on a published, non-prerelease `vX.Y.Z` tag. Downloading both assets counts twice. A user can remove a star, a fork or an asset, so a later count can decrease. [Repositories API](https://docs.github.com/en/rest/repos/repos) · [Releases API](https://docs.github.com/en/rest/releases/releases) · [Release assets API](https://docs.github.com/en/rest/releases/assets)

| 输出 / Output | 含义 / Contents |
| --- | --- |
| `history.json` | UTC 采样时间、仓库、逐资产和发行 ID、成功记录、最近尝试及结果 |
| `history.csv` | 每个成功采样日一行，日期、时间、仓库与三个计数 |
| `trends.svg` | Three zero-based sparklines, current totals and a shared UTC date range. Day one shows a single point. JSON includes the exact successful timestamp. |

同日重跑替换该日的成功样本。对暂时失败有限重试。采集仍失败时保留此前的数值，将图标记为陈旧，并让任务以失败状态结束。首次采集失败时，图上显示等待首个样本。有分支推送权限问题时，维护者应检查工作流日志和针对 `metrics` 分支的仓库规则。

Scheduled jobs can start late. GitHub may disable schedules in inactive public repositories. README images can remain cached after a successful update. To check freshness, inspect `history.json` and the most recent Actions run. [GitHub scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
