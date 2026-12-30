import labels from '../data/labels.zh-CN.json'
import type { Case, Claim, Role } from './types'

const resources = {
  base: { name: '飞书多维表格', url: 'https://www.feishu.cn/product/base' },
  wiki: { name: '飞书知识库', url: 'https://www.feishu.cn/product/wiki' },
  survey: {
    name: '腾讯问卷',
    url: 'https://cloud.tencent.com/document/product/1304/49118',
  },
  coding: {
    name: 'Qoder CN',
    url: 'https://help.aliyun.com/zh/lingma/what-is-qoder-cn',
  },
  extract: {
    name: '千问结构化输出',
    url: 'https://help.aliyun.com/zh/model-studio/qwen-structured-output',
  },
  map: {
    name: '高德地图 JS API',
    url: 'https://lbs.amap.com/api/javascript-api-v2/tutorails/add-marker',
  },
  asr: {
    name: '百炼语音识别',
    url: 'https://help.aliyun.com/zh/model-studio/non-realtime-speech-recognition-user-guide',
  },
  gguf: {
    name: '千问本地模型',
    url: 'https://qwen.readthedocs.io/zh-cn/stable/run_locally/llama.cpp.html',
  },
}

function option(key: keyof typeof resources, use: string) {
  return { ...resources[key], use }
}
function trial(action: string, signal: string, ifNot: string) {
  return { action, signal, ifNot }
}
type Plan = {
  hypothesis: string
  channel: string
  tools: ReturnType<typeof option>[]
  trials: Record<Role, ReturnType<typeof trial>>
}

// Keep the advice outside Case. Changing a goal or updating the playbook cannot
// change a source claim, an imported draft or the evidence for a saved version.
const plans: Record<string, Plan> = {
  hackertube: {
    hypothesis:
      '找中文教程的人可能更在乎“看完能解决哪一步”。这需要一批可信的推荐理由，单靠播放量无法验证。',
    channel:
      '从自己参与的剪辑学习群找试读者。先征得群主同意，只用公开的 B 站视频链接和自己写的短评。',
    tools: [
      option('base', '整理链接、要解决的任务和反对意见，先用表格做片单。'),
      option(
        'extract',
        '可试着按“推荐、质疑、待定”输出标签。用人工样本核对后再考虑替换评论标注环节。',
      ),
    ],
    trials: {
      nocode: trial(
        '用同一组 3 条教程做两张片单，一张只写标题，一张加上“适合谁、解决哪一步”。',
        '隔天再看，能否在一分钟内选中一条，并说出要跟做的步骤？',
        '仍要逐条点开时，给每条加上示范开始的时间。',
      ),
      developer: trial(
        '本机写 6 条中文短评，包含同一视频的两种链接、“不推荐”和“只看第 3 分钟”。先手标，再对照去重和分类结果。',
        '同一视频只留一份，否定句不进入推荐，局部建议保留时间。',
        '有误收就保留原句，把含转折的评论交给人复核。',
      ),
      founder: trial(
        '准备一期“剪掉视频里的长停顿”片单，让 3 名剪辑新手各自选一条跟做。',
        '稍后看谁带着新任务主动再要一期，并记下具体任务。',
        '若只点赞无人跟做，先请一人演示上次卡住的地方。',
      ),
    },
  },
  'fly-pieter': {
    hypothesis:
      '免注册就能试可能带来第二次使用。能否吸引赞助商还取决于受众是否匹配，需分开测试。',
    channel:
      '请独立游戏试玩群的管理员招募以前不认识你的玩家。赞助意向单独找有同类受众的活动主办方核对。',
    tools: [
      option(
        'coding',
        '可辅助编写本地预览页，替代部分 Cursor 编码工作。仍需自行选择和测试 3D 渲染库。',
      ),
      option(
        'survey',
        '收集试玩后的卡点和再次试玩意向。另记实际回访，避免把填表当作回访。',
      ),
    ],
    trials: {
      nocode: trial(
        '画两组手机纸样，分别从填写昵称、直接试玩开始，终点都是完成第一次起飞。',
        '用手指走完两条路径，直接试玩能否少一步且不漏掉操作说明？',
        '若卡在操控，先把起飞提示挪到按钮旁。',
      ),
      developer: trial(
        '做两份本地静态页，只交换昵称框与起飞按钮的先后。在同一台手机各操作 3 次。',
        '比较到首次有效点击的中位用时，再检查小屏是否挡住按钮。',
        '时间接近就检查首屏资源大小，先不加账号系统。',
      ),
      founder: trial(
        '准备两张试单卡，玩家购买一次外观，主办方购买一期展示位。分别写清周期和验收方式。',
        '稍后记录哪类买家愿意约演示，以及对方是否主动提出第二期。',
        '只有单次意向就按单次讨论，不能推算续费或年收入。',
      ),
    },
  },
  genaipi: {
    hypothesis:
      '销售负责人可能愿意为减少漏跟进试一次诊断。前提是能看到具体漏项，也知道由谁确认。',
    channel:
      '先找熟悉的本地销售主管一对一试读，用虚构记录演示。未获授权时不收集客户姓名、电话或聊天内容。',
    tools: [
      option('survey', '先收集流程中的五个问题，替代自建问卷页面。'),
      option(
        'base',
        '按负责人、下次跟进日、待确认项整理结果，先人工做诊断。完整后台的权限和业务逻辑另测。',
      ),
    ],
    trials: {
      nocode: trial(
        '写一条虚构拜访记录，填入客户代号、进展、负责人、下次跟进日、复核人，故意空一格。',
        '稍后请同事看一遍，能否发现漏项并说出该找谁补？',
        '若只看到空格，给每个必填项加一条合格示例。',
      ),
      developer: trial(
        '本机准备 3 行数据，一行缺负责人，一行缺日期，一行已结案且无需日期。写出预期再跑规则。',
        '前两行分别标出正确列，已结案一行不误报。',
        '若误报，先把结案例外写进检查条件。',
      ),
      founder: trial(
        '拟一页试单，约定只检查一周记录里的漏跟进，交一张可修改的清单，由主管确认。',
        '稍后看主管是否愿意约复盘时间并提供获准使用的脱敏样本。',
        '若只愿听介绍，先用虚构样例问清上次漏跟进造成的影响。',
      ),
    },
  },
  geosports: {
    hypothesis:
      '本地球迷可能愿意为熟悉的球队每天答一道题。嘉宾出题、转发和次日回访是三个不同信号。',
    channel:
      '请一个城市球迷群的管理员审看原创题。先确认答案有公开出处，署名前征得出题人同意。',
    tools: [
      option(
        'base',
        '用日期、题目、答案出处和作者列管理题库，先替代 Google Sheets 的录入环节。',
      ),
      option(
        'map',
        '若确实需要地图，可评估场馆点标记。换用前另核坐标、授权与费用，纸面答题无需地图密钥。',
      ),
    ],
    trials: {
      nocode: trial(
        '写 3 道本地球队主场相关的原创题，答案和出处另放一页。',
        '稍后请 3 人独立试答，分开记录谁答完、谁隔天主动再来。',
        '若答案有争议，先限定赛季并补一条可核对的出处。',
      ),
      developer: trial(
        '用本地题表模拟北京时间 23:59、次日 00:01 和同日重开，再删掉次日题测试。',
        '跨日换题，同日不换，缺题时明确显示待补。',
        '若午夜前后出现错题，先统一日期规则再做排行。',
      ),
      founder: trial(
        '给本地球迷社群主理人拟一份联合出题邀请，写明每期只需一题、怎样署名和谁核对。',
        '稍后分别观察是否给题、是否主动转发、读者隔天是否回来。',
        '若只有转发没有回访，换一个题型再试，先不谈长期赞助。',
      ),
    },
  },
  'llm-wiki': {
    hypothesis:
      '产品团队可能愿意维护一份承诺变更簿。前提是每条更正都能追溯到旧依据，而且有人负责复核。',
    channel:
      '用国内产品的公开更新公告做样例，在自己的产品例会上找一名同事试查，避免复制内部资料。',
    tools: [
      option(
        'wiki',
        '用页面树放原文、变更记录和待核问题，先试团队查阅。迁移前另核权限和本地文件需求。',
      ),
      option(
        'extract',
        '可按日期、旧说法、新依据提取候选条目。冲突和来源定位仍由人复核。',
      ),
    ],
    trials: {
      nocode: trial(
        '找前后两版公开公告，把同一功能的承诺、日期和原段落位置各抄一行，圈出变化。',
        '合上公告再打开，能否在一分钟内找到改动前后的两句话？',
        '只找到最新版时，给旧记录补上版本号和原文位置。',
      ),
      developer: trial(
        '把一份中文公告在本机导入两次，再导入更正版，检查每条记录的文档标识和版本指向。',
        '重复导入不新增条目，更正能双向查回旧版与新版。',
        '若旧记录被覆盖，改成追加版本并保留原文摘要。',
      ),
      founder: trial(
        '做一期“本月哪些功能承诺变了”小报，只写一个变化、受影响岗位和待决定事项。',
        '稍后看产品负责人是否据此修改排期或指定复核人。',
        '若只被收藏，围绕一次具体的上线决定重写。',
      ),
    },
  },
  hackerbooks: {
    hypothesis:
      '中文读书会可能更想知道“谁在什么条件下推荐”。需要区分同名作品、不同译本和单纯提及。',
    channel:
      '请一个读书会的组织者带着下月选题试用。只整理公开或获准使用的书评，发言人用代号。',
    tools: [
      option(
        'base',
        '按书名、作者、译者和 ISBN 手工核对版本，分别做讨论表和推荐表。表格本身不提供书目匹配。',
      ),
      option(
        'extract',
        '可试提取书名和态度，保留原句。遇到反讽或同名电影时交给人确认。',
      ),
    ],
    trials: {
      nocode: trial(
        '选 3 本候选书，用代号记录每人的评价。按提及次数与明确推荐人数分别排一次。',
        '能否指出一本次序变化的书，并查到导致变化的原句？',
        '若有同名作品，补上作者和版本后再排行。',
      ),
      developer: trial(
        '本机构造同名电影、两种译本、同人重复推荐和“完全不推荐”四类样本，约定按作品计数。',
        '同人对同一作品只计一次，电影与否定句不增加推荐数，译本信息保留。',
        '若误合并，先分开作品编号和版本编号，歧义留待人工确认。',
      ),
      founder: trial(
        '给读书会准备同一组选书的两版清单，分别突出讨论热度与适读条件。',
        '稍后请组织者定下月书目，看是否引用清单中的理由并索要下一期。',
        '若只按阅读时间选书，先补页数和预计共读周期。',
      ),
    },
  },
}

const candidates: [RegExp, ReturnType<typeof option>][] = [
  [
    /llama\.cpp|\bgguf\b|\bggml\b/i,
    option(
      'gguf',
      '若需要离线推理，可核对千问 GGUF 模型与设备、运行程序的兼容性。',
    ),
  ],
  [
    /\bwhisper\b|语音识别|录音转写|音频转写/i,
    option(
      'asr',
      '若允许云端转写，先用自制中文音频核对专名。要求离线时保留本地方案。',
    ),
  ],
  [
    /maplibre|mapbox|google maps|地图/i,
    option('map', '若只需标记地点，可先核对点标记能力、坐标与授权。'),
  ],
  [
    /cursor|replit|claude code|codex|copilot|编程助手/i,
    option(
      'coding',
      '若只需辅助编码，可用同一份小样比较改动能否通过测试。托管能力另核。',
    ),
  ],
  [
    /notion|obsidian|confluence|知识库/i,
    option('wiki', '若需多人查阅，先试用页面树整理公开材料，再检查权限边界。'),
  ],
  [
    /google sheets|airtable|excel|表格/i,
    option('base', '若需多人录入，先手工对照字段和导出结果。'),
  ],
  [
    /typeform|google forms|问卷/i,
    option('survey', '若需收集反馈，可先试填一份不含个人信息的问卷。'),
  ],
  [
    /openai|chatgpt|\bgpt|claude|gemini|大模型/i,
    option('extract', '若需要提取字段，可用中文对照样本比较漏项和误填。'),
  ],
]

function template(c: Case): Plan {
  const stack = c.sections.stack
  const match = (value: string) => {
    const material = value.replace(/https?:\/\/\S+/gi, '')
    return candidates.filter(([pattern]) => pattern.test(material))
  }
  const found = match(stack.text)
  const tools =
    stack.kind === 'unknown'
      ? []
      : (found.length ? found : match(c.name))
          .slice(0, 2)
          .map(([, tool]) => tool)
  return {
    hypothesis:
      '先确认一类国内用户最近遇到过相同问题，并能说明现有做法哪里费时。原项目的收入和流量不能直接套用。',
    channel:
      '从你有权联系的同行中约一人，带一份自制的中文样本走一次流程。若接触不到目标用户，先记录渠道缺口。',
    tools,
    trials: {
      nocode: trial(
        '用手头的中文材料手工做一份练习小样，在每一步旁标注谁来确认。',
        '稍后观察对方不听讲解能否完成第一步，并记录卡点。',
        '若须反复解释，只留一个任务和一个已填好的例子。',
      ),
      developer: trial(
        '在本机准备一份中文输入和一份缺字段的输入，对照练习产物记录预期。',
        '正常输入符合预期，缺项时明确报出位置。',
        '先固定一个字段和预期结果，排除环境和工具差异。',
      ),
      founder: trial(
        '把练习产物缩成一次试单，约定需要的样本、交付范围和验收人。',
        '稍后看对方是否愿意给授权样本或约定试用日期。',
        '若只有口头兴趣，先复盘上次问题带来的具体损失。',
      ),
    },
  }
}

export const mainlandTitle = '国内工具与市场适配'
export const mainlandNotice =
  '以下建议面向中国大陆，市场需求仍待验证。备选工具仅供对照，不代表作者使用过。'
export const mainlandCost =
  '可用纸笔或本机文件先试。工具链接指向官方说明，外部服务可能需要账号或付费。'
export const noMatch =
  '未识别出明确的工具替代关系。保留现有工具，用本机表格记录输入、结果和错误。'

export function mainlandPlan(c: Case, versionId: string) {
  const curated =
    versionId === 'seed/' + c.slug + '/1' && Object.hasOwn(plans, c.slug)
  return {
    curated,
    stack: c.sections.stack,
    adapt: c.sections.adapt,
    plan: curated ? plans[c.slug] : template(c),
  }
}

export function claimLabel(claim: Claim, curated: boolean) {
  const state = curated
    ? labels.kinds[claim.kind]
    : claim.kind === 'unknown'
      ? '资料不足'
      : '私人草稿，待复核'
  return [state, ...claim.refs].join(' · ')
}

export function mainlandMarkdown(
  c: Case,
  versionId: string,
  md: (s: string) => string,
) {
  const { curated, stack, adapt, plan } = mainlandPlan(c, versionId)
  const rows = ['## ' + mainlandTitle]
  const claimRow = (title: string, claim: Claim) =>
    title + '（' + md(claimLabel(claim, curated)) + '）　' + md(claim.text)
  rows.push(
    claimRow(curated ? '原案例的工具与模型' : '草稿中的工具与模型', stack),
  )
  if (!curated)
    rows.push(
      claimRow('草稿中的可迁移点', adapt),
      '下方为本地模板，按草稿关键词匹配，未联网核查。',
    )
  rows.push(
    mainlandNotice,
    '### 国内备选工具',
    ...plan.tools.map((t) => '- [' + t.name + '](<' + t.url + '>)　' + t.use),
  )
  if (!plan.tools.length) rows.push(noMatch)
  rows.push(
    mainlandCost,
    '市场假设　' + plan.hypothesis,
    '渠道前提　' + plan.channel,
  )
  for (const role of Object.keys(labels.roles) as Role[]) {
    const t = plan.trials[role]
    rows.push('### ' + labels.roles[role])
    if (!curated)
      rows.push('草稿目标产物　' + md(c.experiments[role].deliverable))
    rows.push(
      [
        '- 先试一步　' + t.action,
        '- 观察信号　' + t.signal,
        '- 若不成立　' + t.ifNot,
      ].join('\n'),
    )
  }
  return rows
}
