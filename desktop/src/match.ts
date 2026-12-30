import { concepts } from './concepts'
import { focus } from './focus'
export type Item = {
  id: string
  name: string
  url: string
  source: string
  desc: string
  category: string
  kind: string
  group: string
  topic?: string
  region?: string
  tags?: string
  lesson?: string
  limit?: string
  model?: string
  batch?: string
  status?: string
  proof?: string
  site?: string
  web?: boolean
}
export type Ref = Item & {
  why: string
  grade?: 'direct' | 'adjacent' | 'manual'
  quote?: string
}
export type Finding = {
  field: string
  task: string
  terms: string[]
  examined: number
  reviewed: number
  mode: string
  queries: string[]
  online: string[]
  methodOnly?: boolean
}
export type Ask = { pain: string; who: string; res: string }
export const empty: Ask = { pain: '', who: '', res: '' }
export const examples = [
  '开完会总要花两小时整理纪要，分不清谁负责哪件事',
  '每次网店上新，整理供货商发来的商品表格要花半天',
  '想用 AI 做副业，看了很多案例却找不到第一位付费客户',
]
type Profile = [string, string, RegExp, string]
const profiles: Profile[] = [
  [
    'memoir',
    '家庭记忆与口述史',
    /口述史|家族史|家族故事|父母.{0,6}(经历|往事|回忆|故事|老照片)|家庭回忆|长辈.{0,4}故事/,
    '家族故事 回忆 口述史 family memoir storytelling',
  ],
  [
    'elderly',
    '长辈照护',
    /养老|老人.{0,6}(独居|吃药|看护|照顾)|独居.{0,5}(老人|父母)|照护|老人跌倒/,
    '养老 老人 照护 老年 eldercare caregiving seniors',
  ],
  [
    'parenting',
    '家长与孩子',
    /(孩子|儿子|女儿|小孩|娃).{0,10}(学习|教育|作业|沟通|手机|说话|叛逆|不听)|亲子教育|育儿|带娃|哄睡/,
    '育儿 亲子教育 儿童 孩子 parenting toddler homework',
  ],
  [
    'family',
    '成年子女与父母沟通',
    /原生家庭|催婚|催生|亲戚.{0,5}(问|相亲)|父母|爸妈|老妈|老爸|我爸|我妈|母亲|父亲|爸爸|妈妈|家里人|跟家人|和家人|代际|家庭(矛盾|沟通|交流|关系)|婆媳|长辈/i,
    '代际 父母 催婚 家庭沟通 亲人 边界 intergenerational familyconversation',
  ],
  [
    'couple',
    '伴侣之间的沟通',
    /夫妻|情侣|另一半|男朋友|女朋友|和对象|伴侣|婚姻沟通|恋爱|老公|老婆/,
    '伴侣 情侣 夫妻 couple relationship',
  ],
  [
    'meeting',
    '会议记录与跟进',
    /开会|(?:开完了?会|散会|会开完|开过会).{0,30}(?:纪要|记录|行动项|分工|转写|待办|谁负责)|会议(纪要|记录|转写|录音)|会议.{0,6}(总结|耗时)|会后.{0,5}(整理|记录)/,
    '会议纪要 会议记录 会议助手 会议录音 meeting transcription minutes',
  ],
  [
    'work',
    '职场沟通与反馈',
    /(老板|上司|领导|主管|同事|团队).{0,9}(沟通|相处|交流|说话|反馈|吵架|冲突|意见)|职场沟通/,
    '职场 反馈 冲突 feedback workplace',
  ],
  [
    'scan-tables',
    '纸质单据转表格',
    /发票|送货单|纸质|票据|扫描件|识别表格|图片转(表格|文字)|\bocr\b/i,
    '发票 单据 识别 扫描 OCR invoice receipt',
  ],
  [
    'catalog-cleanup',
    '网店上新与货品表',
    /上新|商品.{0,6}(上架|表格|录入|清洗|资料)|上架.{0,4}商品|供[货应]商.{0,10}(商品|清单|货品|表|清洗)|网店.{0,12}(整理|商品|表格)|sku/i,
    '商品 上架 货号 网店 电商 货品 进销存 shopify ecommerce seller productcatalog',
  ],
  [
    'stock-watch',
    '库存与补货提醒',
    /缺货|补货|断货|采购价|库存|盘库/,
    '库存 缺货 补货 inventory restock',
  ],
  [
    'store-followup',
    '多店巡检',
    /分店|巡店|连锁店|几家门店/,
    '门店 巡店 零售 retail inspection',
  ],
  [
    'wechat-layout',
    '公众号排版',
    /公众号|推文.{0,8}(排版|版式|模板)|微信排版/,
    '公众号 推文 微信排版 markdown 排版',
  ],
  [
    'niche-jobs',
    '求职与岗位筛选',
    /找工作|岗位|投简历|求职|简历|跳槽|招聘|应聘/,
    '招聘 求职 简历 岗位 面试 resume hiring jobs career',
  ],
  [
    'typing-terms',
    '外贸与行业英语',
    /外贸英语|英文客服|打字练习|英文术语/,
    '打字 英语 单词 typing vocabulary',
  ],
  [
    'review-cards',
    '记忆与复习',
    /复习|背[单词书]|记单词|记忆卡|英语单词|背诵|闪卡/,
    '记忆 复习 背单词 单词 闪卡 flashcard anki spaced',
  ],
  [
    'recipe-prep',
    '备餐与菜单',
    /买菜|做饭|备菜|食谱|菜谱|备餐|吃什么|一日三餐|做菜/,
    '食谱 菜谱 做饭 菜单 买菜 饮食 recipe cooking meal',
  ],
  [
    'rental-calendar',
    '短租房源与排期',
    /民宿|租房|房东|租客|出租房|短租/,
    '民宿 租房 租客 房东 rental airbnb property',
  ],
  [
    'weekly-curation',
    '垂直内容筛选',
    /周刊|信息过载|订阅太多|筛选资讯|信息筛选|聚合资讯/,
    '周刊 资讯 信息聚合 订阅 筛选 newsletter rss curation',
  ],
  [
    'podcast-index',
    '播客与长音频整理',
    /播客|转写|音频.{0,6}(整理|标记|章节)|录音.{0,6}(整理|转文字)/,
    '播客 转录 音频 转写 podcast transcription',
  ],
  [
    'notes-reuse',
    '笔记检索与复用',
    /笔记|知识库|知识管理|收藏.{0,6}(整理|找不到)|文档搜索/,
    '笔记 知识库 文档搜索 知识管理 knowledge notes',
  ],
  [
    'photo-search',
    '照片管理与查找',
    /找照片|照片.{0,7}(找|管理|分类|整理)|图库|相册|素材管理/,
    '照片 相册 图库 图片管理 photo gallery',
  ],
  [
    'city-worksheet',
    '共享办公选址',
    /共享办公|办公地点|工位|数字游民|联合办公/,
    '工位 办公地点 数字游民 coworking nomad',
  ],
  [
    'tool-maintenance',
    '独立工具维护',
    /软件维护|插件维护|维护.{0,8}(插件|开源|小工具)/,
    '维护 翻译插件 subscription maintenance',
  ],
  [
    'admin-kit',
    '小型后台开发',
    /管理后台|后台开发|低代码后台/,
    '后台 低代码 dashboard admin',
  ],
  [
    'pet',
    '宠物照护',
    /宠物|养猫|遛狗|猫咪|我家猫|狗狗|小猫|养狗|猫粮|狗粮|找不到猫/,
    '宠物 猫咪 养猫 养狗 遛狗 宠物狗 cat cats pet pets dog dogs',
  ],
  [
    'trip',
    '旅行与行程规划',
    /旅行|旅游|行程规划|出游|攻略|订机票/,
    '旅行 旅游 行程 攻略 trip travel itinerary',
  ],
  [
    'sales',
    '跟进意向客户',
    /客户跟进|跟单|跟进客户|销售线索|客户管理|crm/i,
    '跟单 客户管理 销售 客户关系 crm leads',
  ],
  [
    'first',
    '找到首位付费客户',
    /第一(位|个|笔|单|批).{0,8}(用户|客户|订单|付费)|首单|找不到.{0,5}客户|怎么.{0,4}找客户|获客|(?:想|开始|如何|哪里|怎样|怎么|找不到地方|去哪|网上|副业|第一次|从零).{0,3}接单(?!后|时|前|流程|系统)|第一桶金|首个客户|(?:找到|寻找|获取|找).{0,5}付费客户/,
    '第一位客户 获取用户 首单 获客 firstcustomers',
  ],
  [
    'idea-review',
    '判断创业想法',
    /副业|创业想法|验证需求|验证想法|没有方向|不知道做什么|怎么赚钱|创业点子/,
    '验证需求 需求验证 想法 创业点子 idea validation',
  ],
]
const near = new Set([
  'family',
  'memoir',
  'elderly',
  'work',
  'parenting',
  'couple',
])
const stops = new Set(
  '几个 一张 一单 或者 一种 也不 一样 实际 不一定 附近 解释 另一 同一 分钟 上个月 顾客 上次 来回 只能 几次 总会 反复 每个 刚刚 还有 大家 经常 让我 他们 东西 比较 想着 不知道 为什么 我们 一个 需要 事情 时候 每天 一些 没有 这个 现在 不会 自己 想要 经常 可以 不能 知道 怎么 每次 进行 碰到 特别 总是 希望 做好 对于 还是 他们 使用 处理 解决 问题 困难 非常 随便 什么 每周 打算 想找 很多 很好 不好 帮助 时间 想做 如何 一直 比如 中国 国内 帮我 用户 希望 感觉 产品 工作 记录 可能 整理 麻烦 开始 赚钱 客户 分析 方案 发现 真的 东西 痛点 不想 创业 ai 测试 软件 应用 服务 工具 平台 用来 今天 无法 交流 沟通 有点 说话 学习 数据 考虑 项目 想法 喜欢 这样 这种 问问 实现 支持 具体 网站 想用 一个小时 花费 起来 关系 了解 效率 但是 别人 只有 方便 已经 时候 最近 这是 问题 一下 给我 自己'.split(
    ' ',
  ),
)
const canon = (s: string) => s.toLowerCase().replace(/[\s-]+/g, '')
const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
export function intent(input: Ask) {
  const q = input.pain
    .trim()
    .replace(
      /(?:不是|并非|不考虑|排除|不想做)[^，。；,]{1,24}(?:而是|，|,|。)/g,
      '',
    )
    .toLowerCase()
  let selected =
    profiles.find((p) => p[2].test(q)) ||
    profiles.find((p) => p[2].test(input.who))
  if (
    selected?.[0] === 'family' &&
    !/原生家庭|沟通|催[婚生]|聊|交流|吵|冲突|结婚|说|边界|控制|相处|话题|意见|理解|相亲|矛盾|相处|冷战|打电话|联系|压力|关系/.test(
      q,
    )
  )
    selected = undefined
  const tokens = Array.from(
    new Set(
      [...segmenter.segment(q + ' ' + input.who)]
        .filter(
          (s) =>
            s.isWordLike &&
            s.segment.length > 1 &&
            !stops.has(s.segment) &&
            !/^\d+$/.test(s.segment),
        )
        .map((s) => s.segment),
    ),
  ).slice(0, 20)
  const topics = concepts(q + ' ' + input.who).slice(0, 4)
  let guard = focus(q + ' ' + input.who)
  if (
    selected?.[0] === 'catalog-cleanup' &&
    !guard &&
    /商品表|供货商|供应商|货品表|上新|颜色|尺码|规格|录入/.test(q) &&
    !/拍图|商品图|摄影|作图|修图|图片/.test(q)
  )
    guard = {
      label: '网店商品资料整理',
      domain:
        /商品|货品|product (?:data|catalog)|e-?commerce|货号|power query|价格表/i,
      task: /数据规范|商品资料|规格属性|商品信息|商品数据|商品字段|csv|sku|product data|product catalogs?|power query/i,
      exclude:
        /图片|出图|商品图|网页监控|app store|照片|生成海报|订单明细|广告投放|竞争情报|商品价格带|热销商品|销售报表/i,
    }

  if (
    guard?.label === '商务邮件起草与润色' &&
    /润色|口吻|措辞|改写|语气|礼貌|翻译|校对/.test(q)
  )
    guard = {
      ...guard,
      task: /润色|措辞|改写|语气|校对|翻译|礼貌|rewrite|polish|tone|translate/i,
    }
  if (
    guard?.label === '餐饮与生鲜补货' &&
    /进多|进货|备货|订货|补货|销量|采购/.test(q)
  )
    guard = {
      ...guard,
      task: /采购|进货|补货|购物清单|备料|订货|库存预警|销量|用量|restock|replenish|procurement|shopping list|demand forecast/i,
    }
  if (
    guard?.label === '广告归因与转化分析' &&
    /哪个渠道|归因|来源|跟踪/.test(q)
  )
    guard = {
      ...guard,
      task: /归因|渠道分析|来源追踪|转化分析|转化跟踪|转化追踪|attribution|conversion tracking|conversion analytics/i,
    }
  const compatible: Record<string, string> = {
    网店商品资料整理: 'catalog-cleanup',
    会议纪要与行动跟进: 'meeting',
    票据识别与录入: 'scan-tables',
    播客章节与时间标记: 'podcast-index',
    岗位检索与匹配: 'niche-jobs',
    门店巡检与整改: 'store-followup',
    职场沟通与反馈练习: 'work',
    商品库存与补货: 'stock-watch',
  }
  if (guard && selected && compatible[guard.label] !== selected[0])
    selected = undefined
  if (
    selected?.[0] === 'first' &&
    /寄养|上门|配送|外贸/.test(q) &&
    !/首单|第一位|第一个/.test(q)
  )
    selected = undefined
  const topic = selected?.[0] || ''
  return {
    topic,
    guard,
    topics,
    external:
      topic ||
      (guard &&
      [
        '文件定稿确认',
        '教学视频章节与时间戳',
        '门店选码问答',
        '论文翻译与引文核对',
        '访谈转写与纪要',
        '多地址路线规划',
      ].includes(guard.label)
        ? guard.label
        : '') ||
      topics[0]?.label ||
      '',
    label:
      guard?.label ||
      selected?.[1] ||
      topics
        .slice(0, 3)
        .map((g) => g.label)
        .join(' · ') ||
      tokens.slice(0, 3).join(' · ') ||
      '待补充场景',
    anchors: selected?.[3].toLowerCase().split(' ') || [],
    tokens,
    query: q,
    close: near.has(topic),
  }
}
const lookup = new WeakMap<Item, string>()
function index(v: Item) {
  let val = lookup.get(v)
  if (!val) {
    val = [v.name, v.desc, v.tags, v.lesson].join(' ').toLowerCase()
    lookup.set(v, val)
  }
  return val
}
const has = (s: string, k: string) =>
  /^[a-z0-9]+$/.test(k)
    ? new RegExp('\\b' + k + 's?\\b', 'i').test(s)
    : s.includes(k)
const weightFirst = [
  'lesson-customers',
  'lesson-manual',
  'lesson-x-diy',
  'lesson-users-video',
  'lesson-pricing',
  'lesson-x-landing',
]
const weak =
  /^[\s.?？!。0-9a-z]{0,3}$|^.{0,4}(测试|试试)$|^(不知道|随便|哈哈|没什么|有问题|你好|好烦|天空是蓝色的|我喜欢天空)/i
const fit: Record<string, RegExp> = {
  'catalog-cleanup':
    /上架|上新|货号|商品信息|商品表|商品图片|商[品家].{0,8}管理|listing|ecommerce|shopify|电商.{0,8}(表|商品|管理)|产品数据/i,
  meeting: /会议|meeting/i,
  pet: /宠物|\bcats?\b|\bdogs?\b|猫咪|养猫|养狗|遛狗/i,
  'wechat-layout': /公众号|微信排版|排版/i,
  'scan-tables': /扫描|ocr|invoice|receipt|发票/i,
}
export function rank(
  input: Ask,
  rows: Item[],
  vec: [number, number][] = [],
  extra: Item[] = [],
): Ref[] {
  const t = intent(input)
  if (
    !t.topic &&
    !t.guard &&
    !t.topics.length &&
    (!t.tokens.length || weak.test(t.query))
  )
    return []
  const scores = new Map(vec)
  const scored: { v: Item; n: number; why: string }[] = []
  const specificity = t.tokens.filter((w) => !t.anchors.includes(w))
  for (let i = 0; i < rows.length + extra.length; i++) {
    const v = i < rows.length ? rows[i] : extra[i - rows.length],
      sim = scores.get(i) || 0
    // A tag cloud is useful for browsing but cannot establish a product capability.
    if (
      v.kind === 'tool' &&
      v.desc.startsWith('目录分类为') &&
      !t.query.includes(v.name.toLowerCase())
    )
      continue
    if (
      v.topic &&
      near.has(v.topic) &&
      v.topic !== (t.guard?.label === '职场沟通与反馈练习' ? 'work' : t.topic)
    )
      continue
    if (t.guard) {
      const g = t.guard,
        desc = (v.name + ' ' + v.desc).replace(
          /(?:无|不支持|未提供|没有|不含)(?:任何)?(?:定位|追踪|跟踪|广告|监测|记录|注册)|\b(?:no|without) (?:tracking|ads|registration)\b/giu,
          '',
        )
      if (g.exclude?.test(desc) || !g.domain.test(desc) || !g.task.test(desc))
        continue
      const overlap = t.tokens.filter((w) => desc.toLowerCase().includes(w))
      const n =
        (v.id === t.topic ? 80 : 10) +
        (v.lesson ? 12 : 0) +
        Math.max(0, (sim - 0.81) * 135) +
        Math.min(12, overlap.length * 3) +
        (v.kind === 'case' ? 4 : 0)
      const hits = [
        ...new Set([
          desc.match(g.domain)?.[0],
          desc.match(g.task)?.[0],
          ...overlap,
        ]),
      ].filter(Boolean)
      scored.push({ v, n, why: g.label + ' · ' + hits.slice(0, 4).join('、') })
      continue
    }
    if (t.close) {
      if (
        v.topic !== t.topic &&
        !(v.group === '我的资料' && t.anchors.some((w) => has(index(v), w)))
      )
        continue
      const cues = t.tokens.filter((w) => w.length > 1 && index(v).includes(w))
      const support = v.kind === 'research' ? 3 : v.kind === 'case' ? 2 : 0
      let bump = 0
      if (
        t.topic === 'family' &&
        !/婚|相亲|恋爱/.test(t.query) &&
        /催婚|婚恋|相亲/.test(v.name)
      )
        continue
      bump += t.tokens.filter((x) => v.name.includes(x)).length * 6
      scored.push({
        v,
        n: 10 + support + bump + Math.min(4, cues.length) * 2 + sim,
        why: t.label + ' · ' + (cues.slice(0, 3).join('、') || v.category),
      })
      continue
    }
    if (v.topic) continue
    if (t.topic === 'first') {
      const k = weightFirst.indexOf(v.id)
      if (k >= 0)
        scored.push({
          v,
          n: 100 - k,
          why: '首单方法 · 只说明获客步骤，不能证明有人会付费',
        })
      continue
    }
    const same = v.id === t.topic
    if (same) {
      scored.push({ v, n: 120, why: '实操样本 · ' + t.label })
      continue
    }
    const text = (v.name + ' ' + v.desc).toLowerCase()
    const exact = t.tokens.filter((w) => has(text, w))
    const keys = t.anchors.filter((w) => has(text, w))
    const name = v.name.toLowerCase(),
      named = name.length >= 3 && t.query.includes(name)
    if (
      !named &&
      t.topic &&
      (!keys.length || (fit[t.topic] && !fit[t.topic].test(text)))
    )
      continue
    if (!t.topic && t.topics.length && !named) {
      const desc = (v.name + ' ' + v.desc).toLowerCase()
      const matched = t.topics
        .map((g) => g.terms.find((w) => has(desc, w)))
        .filter(Boolean)
      if (
        !matched.length ||
        (!exact.length && sim < 0.86 && matched.length < 2)
      )
        continue
      if (
        t.topics.length > 1 &&
        matched.length < 2 &&
        (!sim || exact.length < 2)
      )
        continue
      const n =
        matched.length * 6 +
        exact.length * 3 +
        (v.kind === 'case' ? 2 : 0) +
        Math.max(0, (sim - 0.84) * 130)
      scored.push({
        v,
        n,
        why:
          '场景与原文 · ' +
          [...new Set([...matched, ...exact])].slice(0, 4).join('、'),
      })
      continue
    }
    if (
      !named &&
      !t.topic &&
      (!exact.length ||
        (exact.length === 1 &&
          t.tokens.length > 2 &&
          (sim < 0.89 || exact[0].length < 3)))
    )
      continue
    if (
      !named &&
      !t.topic &&
      exact.length === 1 &&
      exact[0].length <= 2 &&
      (!sim || !v.desc.toLowerCase().includes(exact[0]))
    )
      continue
    if (!named && !same && v.kind === 'tool' && !exact.length) continue
    if (
      t.topic === 'pet' &&
      /追踪|走丢|丢了|找不到|定位/.test(t.query) &&
      !/追踪|定位|追踪器|lost|tracker|locat|gps/.test(text)
    )
      continue
    const extraHits = specificity.filter((w) => has(text, w)).length
    let n =
      (named ? 75 : 0) +
      exact.length * 3 +
      keys.length * 2 +
      Math.min(4, extraHits * 2) +
      Math.max(0, (sim - 0.83) * 120) +
      (v.kind === 'case' ? 1 : 0) +
      (v.group === '我的资料' ? 3 : 0)
    if (!named && !t.topic && n < 6.2) continue
    if (!named && t.topic && n < 5) continue
    if (/关闭|非活跃/.test(v.status || '')) n -= 2
    if (v.kind === 'voice' || v.kind === 'show') n -= 1
    const hits = [...new Set([...exact, ...keys])].slice(0, 4)
    scored.push({
      v,
      n,
      why:
        (named ? '项目名称' : sim ? '语义与关键词' : '关键词') +
        ' · ' +
        (hits.join('、') || v.name),
    })
  }
  scored.sort((a, b) => b.n - a.n)
  const groups = new Map<string, number>(),
    hosts = new Set<string>(),
    seen = new Set<string>(),
    out: Ref[] = []
  for (const { v, why, n } of scored) {
    if (out.length >= 10) break
    const domain = new URL(v.url).hostname.replace(/^www\./, '')
    const g = t.close || v.group === '产品与运营手册' ? domain : v.group
    if (
      (groups.get(g) || 0) >= (t.close ? 1 : t.topic === 'first' ? 4 : 3) ||
      seen.has(canon(v.name))
    )
      continue
    const identity = canon(v.name.split(/\s+\(YC | [–—] /i)[0])
    if (identity.length > 2 && hosts.has(identity)) continue
    hosts.add(identity)
    if (n < 4 || (!t.topic && n < Math.min(10, scored[0].n * 0.5))) continue
    groups.set(g, (groups.get(g) || 0) + 1)
    seen.add(canon(v.name))
    out.push({ ...v, why })
  }
  return out
}
export const label: Record<string, string> = {
  case: '产品案例',
  tool: '开源工具',
  research: '调查研究',
  voice: '用户声音',
  show: '发布记录',
  method: '实践方法',
}
export const pretty = (n: number) => n.toLocaleString('en-US')
export class RequestFailure extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}
export async function post(path: string, body: any) {
  let r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-BuildLens': 'atlas' },
    body: JSON.stringify(body),
  })
  // Temporary shares can outlast an individual HTTP connection. Only poll
  // the job identifier, never re-submit an analysis after a timeout.
  const deadline = Date.now() + 340000
  while (r.status === 202) {
    const { pending } = await r.json()
    if (
      typeof pending !== 'string' ||
      !/^[a-f0-9]{48}$/.test(pending) ||
      Date.now() > deadline
    )
      throw new RequestFailure(504, '等待研究超时，未重复发起。')
    await new Promise((resolve) => setTimeout(resolve, 1750))
    r = await fetch('/api/wait/' + pending, { cache: 'no-store' })
  }
  const data = await r.json()
  if (!r.ok)
    throw new RequestFailure(
      r.status,
      data.error || '本机服务暂不可用',
      data.code,
    )
  return data
}
