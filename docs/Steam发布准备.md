# 《归灯录》Steam 发布准备

Windows x64 · 0.12.0 · 2026 年 12 月 14 日核对

本稿供发行负责人填写 Steamworks、安排测试及送审使用。已准备本地打包工具和单 Depot 预览模板。未操作 Steamworks 后台，未上传构建、送审或发布。以下素材尺寸和时限依照核对日的 Steamworks 公开文档，实际状态以本应用的发行核对清单为准。

## 一、简体中文商店文案

### 简短描述

栖灯镇有一百户人家，也只有一百盏命灯。一个孩子出生的夜里，生死簿上却少了四个名字。选一门行当，在这款短篇单机动作 RPG 中闯过纸人迎亲的长巷，追击群鬼，凑齐套装，查清渡口那盏空灯该留给谁。

### 关于此游戏

三更，纸轿停在巷口。轿里只有一双小鞋，鞋底绣着刚出生的孩子的名字。

守灯人给了你一盏空灯笼。天亮前，你要穿过纸衣巷、栖鹿林和折戟关，去无常殿找掌籍判官，问一问失踪的四个名字。

**从渔村走到雪岭**

在落霞岛写下自己的名字。沿村东的小径穿进桃花林，放轻脚步走近鹿群，再去晴沙滩听潮。在五处野外追踪头领，经过石桥原，穿过丹枫谷和霜岭驿，最终抵达烬海古道。走过的路会记在舆图上，往后可以搭驿路直达。

**三种行当，三种破阵法**

斩夜人贴身横扫，第三剑打出重击。引雷师先把群鬼冻在原地，再引来五道天雷。役灵使摇铃唤出灵狼，在幽莲中边打边回血。每种行当有四门武学，升到三重时可选一条进阶路线，在安全区可以免费重修。点中目标就能追击，看到脚下亮起红圈，记得给自己留一次闪避。

**多刷一趟，换个打法**

每章连破三阵，再战一名首领。击败敌人后，亲自走到物品上收起战利品。试穿时转个身，看衣甲和兵器的变化。回镇可换装、强化和出售。六个部位可混搭四种套装。凑齐两件逐影提高暴击，穿满四件还能加快攻速。也可以留两个位置给借命，在交战中吸取气血。

**四道悬赏，四张残页**

红绡愿为有本事的人加赏。你能不服药闯过纸衣巷，或在鬼将现身后四十秒内击败它吗？小满只想找回父亲。替她翻遍四地灯匣，集齐残页，渡口便会多出第三种选择。

**天亮之后，还有百鬼长夜**

达成任一结局，便可带着等级、装备与命印进入下一周目，或挑战百鬼长夜。每层都有异象，破阵后从三项加护中挑选一项，每五层迎战首领。长夜里的加护会随这趟旅途结束，拿到的战利品和最高层数会留下。

支持简体中文、键盘鼠标、离线单人游玩和三个本地存档位。读档从最近的安全区出发，战斗阵次不会保留。

### 后台字段建议

| 字段 | 建议填写 |
| --- | --- |
| 产品名 | 简体中文“归灯录”，英语候选“Lantern's Return”。核准英文名后同步核对标题画面与宣传图 |
| 类别及标签 | 单人，动作角色扮演、2D、俯视、奇幻、战利品、多结局。以标签向导可选项为准 |
| 平台与语言 | Windows 64 位，简体中文界面，剧情用文字呈现，无角色配音 |
| 输入与功能 | 键鼠。控制器支持向导按实测填写。当前不标注手柄支持、Steam 云、成就、排行榜、多人或 Steam Deck 验证 |
| 系统要求 | 逐项实测后填写最低系统版本、CPU、内存、显卡和可用空间。按最终安装目录实测容量预留更新空间，不能用 ZIP 大小替代 |
| 需发行人提供 | 开发者和发行商显示名、有效客服联系方式、区域定价、发行日期、适用的协议及权利信息 |

英语是商店的回退语言。请同时填写英语字段，游戏支持语言仍按实际情况勾选。商店描述内避免网址、其他游戏名称、价格和时效性广告。参见 [Steam 商店页面文字描述](https://partner.steamgames.com/doc/store/page/description?l=schinese) 与 [商店审核要求](https://partner.steamgames.com/doc/store/review_process?l=schinese)。

**英语短描述候选**

One hundred homes. One hundred lanterns. Four names vanish the night a child is born. Choose a sword fighter, a storm caller or a spirit summoner in this short single-player action RPG. Hunt ghosts, collect gear and decide who gets the last light. In-game text is in Simplified Chinese.

**英语长描述候选**

A paper wedding procession stops outside the old shop. Inside the bridal chair is a pair of tiny shoes embroidered with the name of a newborn child. Follow the missing names through four haunted battlegrounds before dawn.

Name your character in a fishing village and hunt five roaming champions on the way to the mountains. Train four skills per class, each with two paths to choose from. Walk over fallen treasure to collect it.

Fight at close range, freeze a crowd and call down lightning, or summon a wolf and recover health in a field of spectral flowers. Dodge attacks in real time, clear three waves in each chapter and face its guardian. Repeat battles for loot, upgrade six equipment slots and combine two- and four-piece set bonuses.

Complete optional bounties and search for torn letters that open a third ending. After your first ending, carry your gear and permanent seals into another cycle, or enter the endless night. Pick one of three blessings after each floor and face a boss every fifth floor. Blessings last for one run. Loot and your best floor carry over.

Offline single-player with keyboard and mouse. Three local save slots. Loading returns you to your last safe area. In-game text is available in Simplified Chinese only.

## 二、内容调查与 AI 披露

提交商店页和生成版本审核前，先完成一般内容、成人内容和生成式 AI 三部分。逐项核对实际交付的文件，包含未展示或无法进入的内容。预生成内容覆盖开发过程中使用 AI 制作并呈现给玩家的内容，实时生成则看运行时有没有调用生成式模型。参见 [Steamworks 内容调查](https://partner.steamgames.com/doc/gettingstarted/contentsurvey?l=schinese)。

**玩家可见的生成式 AI 使用说明草案**

> 开发期间，我们使用生成式 AI 制作了场景、角色与怪物图像、界面图标和标题美术，并借助 AI 编写剧情、物品与技能文字，以及音乐和音效的合成程序。图像与文字随游戏安装，音乐和音效由本地程序根据预先编写的乐谱与参数合成。游玩过程中不调用生成式 AI 服务。

**English disclosure draft**

> We used generative AI during development to create backgrounds, character and creature artwork, icons and title art. AI also assisted with story text, item and skill descriptions, and code for music and sound synthesis. Artwork and text ship with the game. Music and effects play locally from prewritten scores and synthesis parameters. No generative AI model runs during gameplay.

**送审备注草案**

> 选择“初入江湖”创建并命名角色。点击右侧“初行 · 桃花林”出村，进入林中后再点右侧的“桃花林 · 寻景”前往晴沙滩，按 M 选纸衣巷并进入秘境。在第一章纸衣巷即可看到纸人、鬼灯、即时战斗和角色倒地表现。后续章节涉及亡者、战争、亲人失散和婴儿生死的文字叙事。战斗包含闪电、法术闪光和震屏，设置中可关闭震屏。按 J 可查阅已解锁的名帖和残页。每章击败五名妖邪后，在首领倒下前打开灯匣，同一周目收齐四张残页后可查看第三个结局选项。任一结局后，渡口开放百鬼长夜。

发行人需按最终版本确认暴力、恐怖、死亡等题材的实际呈现程度，核对 AI 内容和素材授权，再提交调查。程序控制的怪物、随机掉装和 Web Audio 乐谱合成均未在运行时使用生成式模型。若更换素材、添加配音或引入模型，重新核对披露范围。保留[新增地图美术记录](九川美术生成记录.md)、[桃花林取景与素材记录](落霞岛与桃花林.md)、[字体说明](字体授权.md)、素材来源与授权凭据、发行包内的 Electron 和 Chromium 许可文件。

## 三、商店素材交付规格

表内尺寸以像素计。据 [图像资产总表](https://partner.steamgames.com/doc/store/assets?l=schinese)、[商店图像资产](https://partner.steamgames.com/doc/store/assets/standard?l=schinese) 和 [库资产](https://partner.steamgames.com/doc/store/assets/libraryassets?l=schinese) 核对。此表列的是验收目标，实际交付数量需按最终文件清点。

| 用途 | 尺寸与格式 | 美术检查 |
| --- | --- | --- |
| 商店形象图片、库形象图片 | 920 × 430，各一份 | 保证标题清晰，可共用同一版构图 |
| 商店小宣传图 | 462 × 174 | 缩至 120 × 45 时仍认得“归灯录” |
| 商店主宣传图 | 1232 × 706 | 主角、命灯、片名清楚 |
| 商店竖向宣传图 | 748 × 896 | 单独构图，避开人物截断 |
| 库宣传图 | 600 × 900 | 必须有可辨识的标题 |
| 库主页图片 | 3840 × 1240 PNG | 无文字。关键元素置于中心 860 × 380 安全区，预览叠加徽标 |
| 库徽标 | 宽 1280 或高 720，透明 PNG | 仅标题徽标，可保留紧邻徽标的图案 |
| 快捷方式图标 | 256 × 256 ICO 或 PNG | 使用金灯图案 |
| 应用图标 | 184 × 184 JPG | 检查缩小后的主体与背景对比 |
| 页面背景，可选 | 1438 × 810 | 降低亮度，避免干扰正文 |

基础宣传图仅放游戏美术、产品名与正式副标题，移除版本号、宣传口号、销量、优惠及引导购买文字。详见 [图像资产规则](https://partner.steamgames.com/doc/store/assets/rules?l=schinese)。

**实机截图**至少五张，宽高比 16∶9，最低 1920 × 1080。建议依次展示桃花林漫步、纸衣巷横斩、栖鹿林冰封、折戟关灵狼、无常殿首领红圈和百鬼长夜异象。保留实际 HUD，避开结局剧透与后加营销文字。按内容逐张标注年龄适宜性。测试用低分辨率截图单独保留，提交时使用目标尺寸的真实游戏画面。详见 [截图要求](https://partner.steamgames.com/doc/store/assets/standard?l=schinese)。

**玩法宣传片**至少一支，标为“玩法展示”，转码完成后选为商店可见。建议 MP4、H.264、AAC 立体声、1920 × 1080、30 或 60 fps、视频码率至少 5000 kbps。前几秒直接展示追击与闪避，再切换三种行当，展示套装、首领与长夜选加护。不要在片中承诺未实现的功能。转码期间无法发行。参见 [宣传片规格](https://partner.steamgames.com/doc/store/trailer?l=schinese) 和 [生成版本审核要求](https://partner.steamgames.com/doc/store/review_process?l=schinese)。

本地备有 玩法演示 `steam/Guideng-Gameplay-v0.12.0.mp4` 和 落霞岛至桃花林实机 `steam/Luoxia-Grove.mp4`。均使用固定步长录制，需另行测试目标设备的实时帧率。

## 四、Windows 生成版本与 SteamPipe

1. 在项目根目录运行 `python tools/build.py`，确认 `dist/v0.12.0/Guideng/归灯录.exe`、`resources/app`、语言文件、运行库、`LICENSE` 和 `LICENSES.chromium.html` 均在安装树中。保留 ZIP 的 SHA-256 和构建日期供内部复核。
2. 由具备权限的发行人员在后台创建或确认 Windows Depot，加入 Developer Comp 和商店程序包。安装目录建议 `Guideng`，Windows 启动项填 `归灯录.exe`，无额外启动参数。先在测试分支确认中文文件名能从 Steam 库直接启动。
3. 复制 [单 Depot 构建模板](../tools/steam/app_build_guideng.vdf) 到同目录的私有工作副本，换入后台分配的 `<APP_ID>` 和 `<WINDOWS_DEPOT_ID>`。若移到其他目录，同步修正根路径和输出路径。脚本仅递归映射 `dist/v0.12.0/Guideng` 内的文件到 Depot 根目录，预览日志放在 `dist/steam-output`。避免将 ZIP、测试资料、原始素材、账号或存档混入安装树。
4. 模板保留 `Preview = 1`，没有 `SetLive`。具备权限的操作员在自己的 SteamCMD 会话中对工作副本执行 `run_app_build`，先核对日志和文件清单。预览不上传游戏内容。实际上传需另行取得发行授权，在工作副本中移除 `Preview` 行，重新执行并记录 BuildID。不要将密码、验证码或登录令牌写进模板。参见 [SteamPipe 上传与脚本字段](https://partner.steamgames.com/doc/sdk/uploading?l=schinese)。
5. 先用测试分支安装，确认文件与构建清单一致。送审前由授权人将候选 BuildID 设为 `default` 分支上线版本，并发布待处理的 Steamworks 配置。审核使用默认分支。参见 [Steam 生成版本核对清单](https://partner.steamgames.com/doc/store/review_process?l=schinese)。

## 五、发布前验收

- [ ] 在项目根目录分别执行 `node tests/loot.test.cjs`、`node tests/combat.test.cjs`、`node tests/quests.test.cjs`、`node tests/night.test.cjs`、`node tests/arts.test.cjs`、`node tests/drops.test.cjs`、`node tests/outfit.cjs`、`node tests/landscape.cjs`、`node tests/gait.cjs` 和 `python tests/desktop.py`。桌面测试使用隐藏窗口、静音、软件渲染和隔离存档，仅供流程回归。
- [ ] 用干净的 Windows 设备从 Steam 安装。验证首次启动、中文路径、普通用户权限、全屏切换、切换应用后暂停、重新聚焦、断网游玩、退出和重新安装。记录实际机器配置与帧率，确认简体中文字形正常。
- [ ] 在目标硬件上验证真实显卡、扬声器、音乐与音效滑块、静音和关闭震屏。测试密集怪群、首领连招、长夜高层与低配置的帧率和内存变化。
- [ ] 三种行当各开一档，分别验证战斗、换装、强化、满包处理、商店、死亡和重启。旧存档升级后核对等级、命印、锁定装备、已读残页与最高层。桌面配置目录为 `%APPDATA%\Guideng`，应用使用 `guideng://game` 的本地存储。测试前备份，勿用个人存档做覆盖测试。
- [ ] 四章悬赏依次验证不服药破阵、开匣后击败山君、鬼将现身后 40 秒内击败、判官战受伤至多三次。逐章检查失败重试、成功领奖、同周目不重复领赏。分别验证缺页与集齐四页的尾声选项。
- [ ] 达成结局后验证下一周目保留养成、悬赏重新开放。长夜每五层出现首领，战死或退出后临时加护清空，最高完成层数保留，主线没有跳章。
- [ ] 在送审前一周内用最新候选版本从 Steam 库点击“开始游戏”，实际游玩至少五分钟并核验后台完成标记。仅双击 EXE 的测试不能覆盖该检查。参见 [审核流程](https://partner.steamgames.com/doc/store/review_process?l=schinese)。

## 六、需发行方手动完成的事项与排期

1. **登记与建档。** 发行负责人确认产品权利、签约主体、身份、银行和税务信息，完成 Steam Direct 付费及应用建档。官方现列每个产品 100 美元或当地等值金额，对初期发行的前几款产品，缴费到发行之间有 21 天等待期。参见 [Steam Direct](https://partner.steamgames.com/steamdirect?l=english) 和 [登记筹备](https://partner.steamgames.com/doc/gettingstarted/onboarding?l=schinese)。
2. **商店页送审。** 确认标题、客服、价格、平台、系统要求、语言、控制器描述、图像资产及问卷，完成商店状态核对清单并标记就绪待审。官方建议在计划公开商店页至少七个工作日前提交，预留修改时间。获批后需手动发布“即将推出”页面，新产品须公开展示至少两周。参见 [即将推出](https://partner.steamgames.com/doc/store/coming_soon?l=schinese)。
3. **生成版本送审。** 先提交商店页审核，再提交生成版本审核。用接近最终发行、包含全部承诺功能的版本完成默认分支和实机检查。提供审核路径，核对宣传片转码与可见性，处理审核反馈。参见 [发行流程](https://partner.steamgames.com/doc/store/releasing?l=schinese)。
4. **正式发行。** 等待期、公开展示期、商店审批和生成版本审批均满足后，由具有发布应用更改及管理定价与折扣权限的人员核对 BuildID、程序包、价格和首发折扣，在预定时间手动确认发行。审核通过不会自动开售。参见 [发行操作与权限](https://partner.steamgames.com/doc/store/releasing?l=schinese)。
