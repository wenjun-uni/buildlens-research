import type { Item } from './match'

// Curated metadata only. 'fact' is a reviewer's summary, never a verbatim
// quotation. Keep these references separate from all automatic search results.
// Each topic carries object terms, distinctive operations and weaker context.
const catalog = [
  {
    category: '高校校友服务',
    domain: '校友 毕业生',
    task: '退信 退回邮件 重复档案 重复寄送 重复邀请 重复发送 合并档案 档案合并 邮箱变更 更新邮箱 换邮箱 邮箱去重 重复报名',
    hints: '邮箱 邮件 档案 名单 重复 去重 合并 新邮箱',
    sources: [
      {
        id: 'manual-5906e4ab9e921c43c7',
        title:
          '佐治亚大学校友关系部门 · Submitting a Constituent Update Request',
        url: 'https://dar.uga.edu/2026/submitting-a-constituent-update-request/',
        fact: '该校把退信列入联系方式更新请求。发现疑似重复档案时，工作人员提供另一档案的编号和判断依据，交由档案团队核查。',
        limit:
          '这是校方的日常处理流程，没有公布减少重复寄送的比例或每场活动的处理成本。',
      },
      {
        id: 'manual-7d16a7c46c84cd6aec',
        title: '360Alumni · Managing access in your 360Alumni community',
        url: 'https://www.360alumni.com/support/managing-access-in-your-360alumni-community',
        fact: '校友换邮箱可能另建档案。平台建议管理员在审批时查找旧档，确认两个档案属于同一人后再合并。',
        limit:
          '资料针对社区账号审批，没说明活动报名会自动核对历史邮箱，也未验证同名校友的自动匹配准确率。',
      },
    ],
  },
  {
    category: '珠宝定制',
    domain: '金饰 首饰 珠宝 戒指 宝石 旧金 金店 金料 金银加工 黄金',
    task: '旧料 旧饰 改款 改制 拆金 拆解 拆下 余金 金料去向 金料返还',
    hints:
      '拆开 拆出 拆下 重做 翻新 返还 退还 归还 还给 称重 重量 克重 称量 去向 折价 交货 重镶 复用',
    sources: [
      {
        id: 'manual-65d7130d7dcc07c7ef',
        title: 'Diana Porter · Jewellery Remodelling in Bristol',
        url: 'https://www.dianaporter.co.uk/pages/jewellery-remodelling',
        fact: '工作室在设计确认后拆下宝石，逐颗判断能否复用，再称量剩余金属。多余黄金可以折抵尾款，也可作为金块返还。',
        limit:
          '可以据此划分称重和余金处置环节。该页没有公开逐克核对的后台账本，也没有给出通用的损耗率。',
      },
      {
        id: 'manual-924b92e9639534c842',
        title: 'Kimjoux London · Jewellery Redesign & Remodelling',
        url: 'https://www.kimjoux.com/pages/heirloom-jewellery-redesign',
        fact: '这家工坊在设计获批后检查宝石、检测金属。未用的宝石和金属交还顾客，选择使用新金属的客户也可将旧金折价。',
        limit:
          '这是店方公开的交付约定，不能证明某次实物交接准确，更不能据此把每笔重量差直接算成损耗。',
      },
    ],
  },
  {
    category: '运动球衣定制',
    domain: '球衣 队服 球服 运动衫',
    task: '背号 重号 印号 印字 重复号码 号码重复 撞号 同号 重复球号 同一个号码 查重',
    hints: '号码 名单 序号 姓名 昵称 英文名 重复 冲突 印刷 印花 球员名字',
    sources: [
      {
        id: 'manual-14fc12865a1ea1fe7a',
        title: 'Adaki Sports · Team Roster Builder',
        url: 'https://adakisports.com/roster-builder/',
        fact: '球衣商提供可直接粘贴表格的名单工具，录入姓名、号码和尺码后可导出文件。页面明确说明会自动标记重复号码，让用户提交前检查。',
        limit:
          '页面说明了提醒功能，未承诺强制阻止下单或识别所有队别、昵称和前导零的例外。',
      },
      {
        id: 'manual-c8646a8eb9245f3c59',
        title:
          'Dominguez Sport · Names and numbers: checking the roster before printing',
        url: 'https://dominguezsport.com/en/blog/nomi-numeri-errori-roster',
        fact: '厂商建议分开登记球员姓名与实际印字，分组核实重号，让每位球员确认自己那一行。审批后再修改名单需要标记变更。',
        limit:
          '这是印前操作建议，跨组重号可能合理，不能据此规定整张订单号码必须全局唯一，也没有节省返工的实测数据。',
      },
    ],
  },
  {
    category: '旅行社地接',
    domain: '旅行团 旅游团 景区 景点 导游 旅行社 地接 团体票 计调',
    task: '误点 改约 延误 误时 误车 错过预约 重新预约 赶不上 重排行程 改时段',
    hints: '堵车 时段 改时间 错过 调整 预约 迟到 行程 路线 顺序 绕路 改签 晚点',
    sources: [
      {
        id: 'manual-24b4eba2c49749c365',
        title:
          '武陵源区旅工委办公室｜武陵源核心景区关于对旅行社团队实行分站分时预约游览的实施方案',
        url: 'https://www.wlynews.cn/content/2012/08/09/7482681.html',
        fact: '第四条列出旅行团误点后重新预约的三条路径。导游可请计调改时段，也可请票站电话查余位或到场确认。',
        limit:
          '这是 2012 年特定时段和入口的历史案例。不能当作现行政策，未证明多个景区能共用一个改签接口。',
      },
      {
        id: 'manual-b14741184e129b548e',
        title:
          'A Delay-Robust Touristic Plan Recommendation Using Real-World Public Transportation Information',
        url: 'https://homes.cs.aau.dk/~muniz/rectour_publicTransport.pdf#page=1',
        fact: '研究用土耳其伊兹密尔的景点与公共交通数据，在景点开放时间和行程时长限制下安排游览顺序，并考虑交通延误。',
        limit:
          '研究针对公共交通。景点开放时间比团体票可入场时段宽，未验证旅游大巴通行条件、最短绕行距离或票务改签。',
      },
    ],
  },
  {
    category: '咖啡烘焙',
    domain: '咖啡 烘豆 生豆 熟豆 烘焙商',
    task: '批次追溯 追溯批次 锅次 批次码 批次号 批号 哪锅 哪一锅 烘焙曲线 烘豆曲线',
    hints:
      '杯测 品尝 试喝 曲线 温度 笔记 对不上 包装 袋码 分装 追溯 回查 批次 锅号 批号',
    sources: [
      {
        id: 'manual-b7ccbc05d3a61cf099',
        title: 'Onyx Coffee Lab｜Find My Roast',
        url: 'https://onyxcoffeelab.eu/pages/find-my-roast',
        fact: '这家烘焙商向顾客提供包装批次码查询入口，页面说明输入袋上代码可以查到对应烘焙曲线及透明度信息。',
        limit:
          '已核对入口和说明，未拿实物袋码测试。该页没有披露分装防错或混锅处理流程。',
      },
      {
        id: 'manual-0511d1b5bab5c3b8d1',
        title:
          'Roastnet Factory｜Record a cupping in Factory and score the roast',
        url: 'https://roastnet.ai/en-US/guides/record-a-cupping-in-factory/',
        fact: '杯测指南要求从已完成的锅次中选定一锅，再记录冲煮方式、评分和品尝笔记，便于连同曲线比较同款咖啡不同锅次。',
        limit:
          '厂商文档说明生产端的记录方法，未证明售出的袋子已关联正确锅次。两条资料也不能断定风味变化由烘焙导致。',
      },
    ],
  },
  {
    category: '瓷砖经销',
    domain: '瓷砖 地砖 墙砖 瓷片 补砖',
    task: '色差 补货 同色号 混批 混放 批次追溯 批号',
    hints:
      '补货 追加 加购 补单 批次 款号 色号 发货 送货单 库存 颜色 对不上 原单',
    sources: [
      {
        id: 'manual-787794bba562c01e08',
        title:
          'Creston & Co｜How do I keep spare stock in the same tile shade and batch?',
        url: 'https://www.crestonandco.com/blog/ceramics/keeping-spare-tile-stock-same-shade',
        fact: '行业采购指南建议保留外箱原标，按色号、批号分区存放，并在每张销售单留下客户实际收到的色号和批号。',
        limit:
          '这是备货与分仓建议。原批次已经售罄时，补录编号不能解决缺货，也不能保证邻批砖颜色一致。',
      },
      {
        id: 'manual-911228f875f752e667',
        title: 'SAS｜Tile Batch Traceability After Dispatch',
        url: 'https://sas.peanutsquare.com/blog/tile-batch-traceability-after-dispatch',
        fact: '该经销业务指南用工程补砖说明回查顺序。先由原送货单找到实际发货批次，再查该批次剩余箱数，避免把同款总库存误当作可补库存。',
        limit:
          '厂商描述的追溯流程依赖首次出库记录。没有记录的旧单须另找原箱或实物作比对，文中没有独立的退换货改善数据。',
      },
    ],
  },
  {
    category: '城市停车场',
    domain: '停车场 停车费 停车 道闸 闸口 车牌 车库',
    task: '停车优惠 免停 停车券 商户抵扣 减免 停车抵扣 抵停车费 小票抵扣 停车减免',
    hints: '小票 优惠 免费 抵扣 核销 折扣 优惠券 消费 缴费 登记',
    sources: [
      {
        id: 'manual-22ca2f33477d77a616',
        title: '萨克拉门托市政府｜Merchant Validation Program',
        url: 'https://www.cityofsacramento.gov/public-works/parking/discounts-parking-rates/discounted-parking-rates/merchant-validation-program',
        fact: '市营停车场允许合作商家给符合条件的顾客发放停车优惠券。新券最多抵两小时，顾客可在出口设备扫码，每个码只能核销一次。',
        limit:
          '案例使用专用优惠券和停车票，未说明普通餐饮小票能直接核销，也未证明在闸口扫码能缩短排队。',
      },
      {
        id: 'manual-9fb967b79d6210135a',
        title: 'ParkingChief｜How Merchant Parking Validation Works',
        url: 'https://parkingchief.com/solutions/parking-validation-for-merchants',
        fact: '该停车系统提供商户后台及柜台二维码，顾客扫码把优惠关联到本次停车，在缴费或离场时抵扣，并按商户归集账单。',
        limit:
          '厂商说明的是现场关联流程，未证明顾客离店后可凭普通小票补登，也未验证与现有道闸系统的兼容性。',
      },
    ],
  },
  {
    category: '网球俱乐部',
    domain: '网球 网球场 球馆 球场 球会',
    task: '补时 停场 停赛 关场 复场 复开 雨天退款',
    hints:
      '下雨 雨天 降雨 天气 关闭 暂停 停打 补偿 退款 退费 时长 中断 恢复 开放 余时',
    sources: [
      {
        id: 'manual-e4b9bbf0dd51dbfd4c',
        title: 'Hamilton Park Tennis Club｜Terms of hire',
        url: 'https://play.tennis.com.au/hamiltonparktennisclub/Termsofhire',
        fact: '俱乐部规则要求中途因天气停赛的球员报告预订时段和实际停打时间，再按未能使用的时长退款。',
        limit:
          '这是单家俱乐部的退款规则，仍依赖球员报告，未说明如何处理各场地不同恢复时间或自动补时。',
      },
      {
        id: 'manual-775484f48f8b11083a',
        title: 'CourtReserve｜Overview: CourtReserve Admin Mobile App',
        url: 'https://help.courtreserve.com/en/articles/16358193-overview-courtreserve-admin-mobile-app',
        fact: '管理员可以在场边用手机选择受影响的球场、关闭原因和起止时间，保存前能查看涉及多少笔预订。',
        limit:
          '文档支持按场地登记关场和定位受影响订单，未证明能自动判断积水、测出复开时间或逐单计算补时。',
      },
    ],
  },
  {
    category: '眼镜零售',
    domain: '镜框 眼镜 眼镜店 镜架 眼镜框 镜腿',
    task: '找回原款 找回款号 试戴照',
    hints: '试戴 自拍 照片 拍照 找不到 款号 货号 款式 编号 型号 货架 找回 同款',
    sources: [
      {
        id: 'manual-5f02ed12b85f8996b3',
        title:
          'Previaly｜Can you take photos while trying on glasses in store?',
        url: 'https://previaly.com/en/blog/can-you-take-photos-while-trying-on-glasses',
        fact: '试戴指南建议每拍完一副镜框的上脸照，立即补拍吊牌或镜腿上的编号，方便回家后把照片和款式对上。',
        limit:
          '指南支持在试戴时留存款号。没有拍到编号的旧自拍仍可能无法区分近似款，镜腿上的尺寸数字也不能单独识别款式。',
      },
      {
        id: 'manual-d2e57ea9a16dbdf890',
        title: 'Cosium｜e-StoreConnect display',
        url: 'https://www.cosium.com/en/e-storeconnect-display/',
        fact: '门店展示系统能盘点展架和抽屉中的镜框，店员按条件筛选后，货架上的灯可标出候选镜框。',
        limit:
          '这是厂商展示的门店定位功能，需要相应设备。没有证据表明它能从顾客旧自拍自动识别具体款号。',
      },
    ],
  },
  {
    category: '餐厅排位',
    domain: '餐厅 餐馆 火锅店 火锅 餐桌 饭店 餐饮 四人桌',
    task: '等位 候位 叫号 过号 空桌 到桌通知 翻台 候餐 取号 等桌',
    hints:
      '排队 等号 离开 不在场 桌子 回来 通知 打电话 等回复 等人 回店 预提醒',
    sources: [
      {
        id: 'manual-9aa112450f9608075b',
        title: 'TablesReady｜Customize Your Notifications',
        url: 'https://support.tablesready.com/article/18-customize-your-notifications',
        fact: '餐厅可以在取号通知中加入排队进度链接。顾客回复关键词可确认、取消、签到或告知迟到，系统同时更新等位名单。',
        limit:
          '文档介绍短信和状态更新，没有证明餐厅能准确预测空桌时间，顾客确认也不等于已经回到现场。',
      },
      {
        id: 'manual-37fb717a84653be74e',
        title: 'Toast｜Use Toast Tables',
        url: 'https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist?lang=en_US',
        fact: '前台可以在候位名单中选择一组客人发送到桌通知。开启自动回复后，顾客能用数字确认或离队，前台不用逐一手改状态。',
        limit:
          '这是特定系统的操作说明。它未验证火锅店提前多久通知最有效，也没给出过号后保留位置的统一规则。',
      },
    ],
  },
  {
    category: '独立音乐发行',
    domain: '歌曲 音乐 艺人 厂牌 乐队 歌手 音乐人 新歌 唱片 Spotify DistroKid',
    task: '错挂 串号 认领主页 艺人编号 艺人ID 歌手ID 同名歌手 同名艺人 作品归属 歌曲归属 歌曲挂错 挂错 错绑 串页 混号',
    hints: '同名 头像 主页 名下 混在 归属 混淆 绑错',
    sources: [
      {
        id: 'manual-3d7a24c8f40aebc10b',
        title: 'Spotify for Artists｜Music mixed up with another artist',
        url: 'https://support.spotify.com/la/artists/article/music-mixed-up-with-another-artist/',
        fact: 'Spotify 允许艺人团队在歌曲正式上线前报告错挂问题，并建议通过支持指定艺人 ID 的发行商交付作品，减少同名混淆。',
        limit:
          '该流程只覆盖 Spotify。艺人页归属和头像素材要分别核对，不能假设纠正歌曲归属就会同步修复头像。',
      },
      {
        id: 'manual-e713b3b107808038d9',
        title:
          'DistroKid｜Making Sure Your Music is On the Correct Spotify and Apple Music Page',
        url: 'https://support.distrokid.com/hc/en-us/articles/4401872567699-Making-Sure-Your-Music-is-On-the-Correct-Spotify-and-Apple-Music-Page',
        fact: '发行商支持在上传表单指定目标艺人页，提交后可在发行日前核查 Spotify 与 Apple Music 的归属。发现错误可申请移到已有主页或创建新主页。',
        limit:
          '平台最终决定作品归属。这里未验证国内音乐平台是否开放同样的查询或纠错能力，也不能据此承诺自动修复。',
      },
    ],
  },
]
export const manualIndex: Item[] = catalog.flatMap(
  ({ category, domain, task, hints, sources }) =>
    sources.map(({ id, title, url, fact, limit }) => ({
      id,
      name: title,
      url,
      desc: fact,
      limit,
      category,
      kind: 'research',
      group: '人工核对原文',
      source: new URL(url).hostname.replace(/^www\./, ''),
      tags: [domain, task, hints].join(' '),
    })),
)
function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·-]+/g, '')
}
const words = (text: string) =>
  [...new Set(text.split(' ').map(normalize))]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
const index = catalog.map((group) => ({
  domain: words(group.domain),
  task: words(group.task),
  hints: words(group.hints),
  sources: manualIndex.filter((v) => v.category === group.category),
}))

// Document frequency is computed per topic so two guides for one operation
// do not reduce its value. Neither repeated words nor nested phrases vote twice.
const df = new Map<string, number>()
for (const group of index)
  for (const word of new Set([...group.domain, ...group.task, ...group.hints]))
    df.set(word, (df.get(word) ?? 0) + 1)
const weight = (word: string) =>
  (1 + Math.log((index.length + 1) / (1 + (df.get(word) ?? 0)))) *
  Math.min(1.35, word.length / 2)

function measure(group: (typeof index)[number], query: string) {
  let remaining = query
  function find(terms: string[]) {
    const hits: number[] = []
    for (const word of terms)
      if (remaining.includes(word)) {
        hits.push(weight(word))
        remaining = remaining.replaceAll(word, '|')
      }
    return hits.sort((a, b) => b - a)
  }
  const domain = find(group.domain)
  if (!domain.length) return 0
  // A compound operation may contain the object itself. Check complete
  // phrases against the original query before collecting weaker clues.
  const residual = remaining
  remaining = query
  const task = find(group.task)
  remaining = residual
  const hints = find(group.hints)
  if (!task.length && hints.length < 2) return 0
  const context = task.length ? 0 : hints.slice(0, 3).reduce((a, b) => a + b, 0)
  return domain[0] + (task[0] || 0) + (task[1] || 0) * 0.5 + context * 0.5
}

export function manualMatches(q: string): Item[] {
  const query = normalize(q.slice(0, 2200))
  if (query.length < 4) return []
  const [best, second] = index
    .map((group) => ({ group, score: measure(group, query) }))
    .sort((a, b) => b.score - a.score)
  if (!best || best.score < 5 || second?.score >= best.score * 0.85) return []
  return best.group.sources.slice()
}
