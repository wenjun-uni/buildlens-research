import type { Outline, Study } from './plan'

// A proposed object is separate from what any source actually promises.
// These patterns apply to the operator's words, never to a retrieved title.
export type Proposal = {
  title: string
  point: string
  design: string
  sample: string
  audience: string
  constraint: string
  value: string
  kind: '示例' | '产品构想' | '问题边界'
}
export function proposal(s: Study, local: Outline): Proposal {
  const p = s.input.pain,
    a = s.ai
  const kind = '示例'
  if (
    /会议|开会|开完会|散会|周会|会后|例会|晨会|纪要/.test(p) &&
    /负责|分工|行动项|待办|任务|承诺|认领|没人接|谁做/.test(p)
  )
    return {
      kind,
      title: '一份能分清承诺与建议的会议纪要',
      point:
        '同一句“可以做”可能只是建议。缺少明确的承诺人，即使纪要写得很短，散会后仍然得逐个追问。',
      design:
        '纪要只把明确承诺写进分工表，每条保留一句发言依据。建议和悬而未决的问题另外显示，谁负责、何时交付都能回到原话核对。',
      sample:
        '项目例会　｜　对外报价\n\n采购代表说　“我周四下班前把两版报价差异发到群里。”\n交付物\t负责人\t截止时间\t验收标准\n报价差异表\t采购代表\t周四下班前\t两版逐项对照\n\n讨论建议　“最好再找一家供应商。”　尚无人承诺\n待决事项　“运费计入哪一版？”　口径未定\n\n群内摘要　采购代表周四下班前发两版报价对照。新增供应商还在讨论，运费口径待定。',
      audience: '经常代团队整理会议记录、会后还要追问分工的人',
      constraint:
        '说话人识别错误也会造成错派。没有明确承诺的发言要保留为待确认项。内部记录涉及保密和授权。',
      value:
        '可按一场会议交付分工表和出处索引。整理由谁承担、会后少追问几次，决定这层服务比现有转写工具多值多少钱。',
    }
  if (
    /排队|取号|叫号|排号|等位|候位|候诊|等桌|候补/.test(p) &&
    /失联|走了|离开|过号|空位|空桌|空着|联系|回复|电话|通知|没到|不在/.test(p)
  )
    return {
      kind,
      title: '空位出现前，哪些人还在等？',
      point:
        '空位状态和排队人的去留是两类信息。只在位置空出来后逐个联系，等待回复的时间就会占用空位。',
      design:
        '给排号记录增加“仍在等、稍后返回、已离开、未回复”四种状态。前台能看到最后确认时间，未回复的顾客仍保留原排号，由工作人员按现场规则判断。',
      sample:
        '候位台　｜　18:40　可用位置 1 个\n\n排号\t最后反馈\t更新时间\nA17\t稍后返回\t18:35\nA18\t仍在等\t18:39\nA19\t未回复\t—\n\n提醒预览　您好，您的排号 A17 即将轮到。您可以回复 1 继续等待、2 稍后回来、3 取消。最终顺序以现场安排为准。',
      audience: '现场负责排号和安排空位的工作人员',
      constraint:
        '反馈只代表意向。顾客能否及时返回、何时顺延以及是否有权发送通知，都需要现场规则支持。',
      value:
        '可按单点交付一套候位状态表和通知文案。只有空位到实际入座的时间缩短，才有理由为自动通知和系统对接额外付费。',
    }
  if (
    /同名|串号|混在|错挂|挂错|误绑|串了/.test(p) &&
    /平台|账号|主页|归属|发行|艺人|歌手/.test(p)
  )
    return {
      kind,
      title: '用主页标识核对归属，把同名和错挂分开',
      point:
        '名称相同无法证明是同一人。用已确认的目标主页和实际展示页对照，才能区分挂错主页与头像错误。',
      design:
        '每个平台保留一份已确认主页的链接或编号。发布后单独标出归属不符、头像不符和缺少基准三类例外，输出可交给平台的证据摘要。',
      sample:
        '发布归属核对　｜　作品 07\n\n渠道\t目标主页\t实际主页\t判断\n平台甲\tID 201\tID 217\t归属不符\n平台乙\tID 809\tID 809\t归属一致，头像待核\n平台丙\t未确认\tID 660\t依据不足\n\n反馈草稿　作品 07 目前出现在主页 217，已确认的目标主页为 201。随附发布记录和页面截图，申请核对作品归属。',
      audience: '需要跨平台核对内容发布结果的发行或运营人员',
      constraint:
        '平台能否提供稳定编号、接受纠错申请和修复头像是三个不同问题，报告无法替平台完成修改。',
      value:
        '服务可以按一次发布、覆盖的平台数和异常记录数定价。可交付的是可核对的归属报告，平台处理时效不在交付范围内。',
    }
  if (
    /商品|货号|供货|供应商|网店|上架|上新/.test(p) &&
    /表格|规格|导入|上架|商品表|excel|字段/i.test(p)
  )
    return {
      kind,
      title: '上架前先找出不能直接导入的商品行',
      point:
        '同一规格可能有几种写法，同一货号也可能对应不同规格。批量复制会把这些冲突一起带进店铺。',
      design:
        '供货表保留原始行号，另生成店铺模板和异常单。每条异常能定位到来源行，缺价格、货号重复或单位冲突的记录不自动覆盖。',
      sample:
        '上新预检　｜　商品批次 04\n\n原表行\t货号\t规格\t结果\n12\tB07\t蓝 / M\t可导入\n13\tB07\t蓝 / L\t同号不同规格，暂缓\n14\tC11\t黑 / S\t缺单价，暂缓\n\n供货方回函草稿　请核实第 13 行是否应使用独立货号，并补充第 14 行的含税单价。',
      audience: '接收多家供货商表格、需要反复上新的店铺运营人员',
      constraint:
        '货号是否必须唯一取决于平台规则。模板本身能处理的校验，不适合重复收费。',
      value:
        '可按一批表格交付标准文件和异常清单。报价要覆盖表头映射、人工校对与供货方修改后的复查。',
    }
  if (
    /第一个付费客户|第一位客户|首单|第一位付费客户|第一单|第一笔收入|第一个客户|首位客户|最早的客户|初期获客/.test(
      p,
    ) ||
    (/副业|接单|独立开发|自由职业/.test(p) &&
      /哪里找|没.{0,4}客户|第一|获客|找不到/.test(p))
  )
    return {
      kind,
      title: '第一笔收入，可能来自替人修好一份现成材料',
      point:
        '创业案例能说明别人做过什么，你还缺的是一个有具体交付期限、能直接判断结果好坏的人。',
      design:
        '一个可报价的切口是把零散消息整理成可直接发布的通知，保留原始时间与对象，单列待核信息。对方可以当场判断成品能否发出去。',
      sample:
        '消息改写服务　｜　活动报名\n\n原始消息　“周五下班前把报名表发到群里，场地我晚点说。”\n可发布版　请参加活动的同事在本周五下班前将报名表发至本群。活动场地将另行通知。\n待核信息　具体场地、报名表链接\n交付范围　一份群通知、一次事实修订，不代发消息。',
      audience:
        '经常整理活动信息、需要把零散消息转成正式通知的人，这是一种潜在客户假设',
      constraint:
        '这个例子只能展示交付价值，现有资料无法证明你身边有人愿意为它付费。',
      value:
        '报价单位可以是一份可发布成稿和一次事实修订。若对方只有偶发需求，按件比订阅更容易讲清价值。',
    }

  // Reuse the existing library of task-specific worked examples without its
  // execution schedule. Uncertain matches fall through to the proposed scope.
  const draft = local.sample.split('\n\n复测｜')[0]
  const worked = draft.split('可替换示例 · 以下为虚构演示\n')[1]
  const example =
    worked ||
    (!draft.includes('自用草稿') && !draft.includes('____') ? draft : '')

  const audience = s.input.who || a?.customer || (example ? local.who : '')
  const measure = local.sample.split('复测｜')[1]?.split('？')[0]
  const task = local.title
  if (a?.offer) {
    const title =
      a.offer.match(/《([^》]{2,38})》/)?.[1] ||
      a.offer.match(
        /(?:交付|提供|生成|制作|设计|做出)(?:一个|一张|一份|一套|一条|一款)?([^，。；：、]{3,28})/,
      )?.[1] ||
      (s.research?.field ? s.research.field + '的产品切入点' : '产品切入点')
    const use = a.offer.split(/[。；]/)[0]
    return {
      kind: '产品构想',
      title,
      point: a.problem,
      design: a.offer,
      sample: [
        '交付说明　｜　' + title,
        '使用对象　' + audience,
        '交付范围　' + a.offer,
        a.pitch && '沟通文案　' + a.pitch,
      ]
        .filter(Boolean)
        .join('\n\n'),
      audience,
      constraint: a.risks,
      value: measure
        ? '服务的议价依据是' +
          measure +
          '。交付报价需要包含人工复核和异常处理的时间。'
        : '可把“' +
          use.slice(0, 45) +
          (use.length > 45 ? '…' : '') +
          '”作为一次交付的报价边界。持续代运营和额外修改另算。',
    }
  }
  if (example) {
    const parts = example
      .split('\n')
      .map((line) => line.split(/[｜\t]/))
      .filter((pair) => pair.length > 1 && pair[0].length < 12)
    const labels = [...new Set(parts.map((pair) => pair[0]))].slice(0, 4)
    return {
      kind,
      title: task,
      point: measure
        ? '这项改动是否有用，取决于' + measure + '。'
        : local.offer.split('。')[0] + '。',
      design:
        labels.length > 1
          ? '成品把“' +
            labels.join('”“') +
            '”放在同一份材料里，让接手人看到原始信息与处理结果的对应关系。'
          : local.offer.split('。')[0] + '。',
      sample: example,
      audience,
      constraint: local.risk,
      value:
        '可按一份' +
        task +
        '和一次修订估算交付成本。若现有工具已能给出相同的结果，单独收费的空间就很有限。',
    }
  }

  // A provisional design for tasks without a specialist template. No
  // unsupported source features or customer claims enter this branch.
  const title =
    s.research?.field && !/通用|未知|待补/.test(s.research.field)
      ? s.research.field + ' · '
      : ''
  if (
    /核对|核销|错漏|重复|重号|同名|归属|对账|不一致|混淆|弄混|漏掉|差额|录错|发错|错放|放错|对不上|版本|改了|对错/.test(
      p,
    )
  )
    return {
      kind,
      title: title + '只标出需要人判断的差异',
      point:
        '把已确认的记录和最新收到的内容并排保留，异常就可以定位到具体字段。即使两条记录看起来很像，也能区分信息变更、编号冲突和缺少依据。',
      design:
        '同一编号下展示新旧值和来源位置。重号或关键值缺失时保留原件并暂停自动合并，正常记录不需要重复检查。',
      sample:
        '差异报告　｜　同一批次的两份记录\n编号\t原记录\t新记录\t处理结果\nA01\t12\t12\t一致\nA02\t08\t18\t差异，待核\nA03\t09\t缺失\t保留原值\n\n待核摘要　A02 的最新记录与已确认值不同，A03 缺少依据，两项均未覆盖。',
      audience,
      constraint:
        '如果编号会被重复使用，单靠编号不能判定同一对象。原件是否可信、哪一份可作为基准，仍然需要业务方确认。',
      value:
        '可按一批材料交付差异表和原件索引。收费空间取决于复查耗时和一次误处理的返工代价。',
    }
  if (
    /翻遍|找不到|找不着|查找|定位|检索|找半天|在哪|哪一|哪份|哪棵|搜索|分不清/.test(
      p,
    )
  )
    return {
      kind,
      title: title + '把模糊描述变成可回查的索引',
      point:
        '相似对象仅靠名称很难分清。将稳定编号、所在位置和最近变动放在一起，查询结果就能回答“是哪一个、在哪里、凭什么确认”。',
      design:
        '搜索结果并列显示候选项、区别和原始依据。证据不足时显示多个候选，避免系统默认选中最像的一项。',
      sample:
        '检索结果　｜　两个相似对象\n标识\t位置\t上次变动\t核对依据\nA-07\t东区 2 排\t周一更新\t照片 07\nA-08\t东区 3 排\t本周未变\t照片 08\n\n两项名称相同，位置和上次变动不同。',
      audience,
      constraint:
        '对象被移动或更名后，索引可能失效。需要知道谁维护对应关系，才能估算长期成本。',
      value:
        '首次建索引和后续维护是两笔成本。只有查找时间的节省足以覆盖更新负担，持续服务才值得收费。',
    }
  if (
    measure &&
    task !== '一次前后对照单' &&
    !/启动卡|两练小卡|一次安排/.test(task)
  ) {
    const fields = (draft.split('\n\n')[1] || '')
      .split('\n')
      .map((line) => line.match(/^([^｜]{1,16})｜/)?.[1])
      .filter(Boolean)
    return {
      kind: '产品构想',
      title: title + task,
      point: '衡量这个构想的关键信号是' + measure + '。',
      design: fields.length
        ? '最小版本只保留这些信息　' + fields.join('、') + '。'
        : '交付单位是一份' + task + '，可在原有流程中独立使用。',
      sample: [
        task,
        '应用情境　' + p,
        ...fields.map((field) => field + '　待填写'),
        '可观察的变化　' + measure,
      ].join('\n'),
      audience: s.input.who,
      constraint: local.risk,
      value: '单件交付可以按实际用时和修订次数估算成本。',
    }
  }
  return {
    kind: '问题边界',
    title: '现有线索还不能确定可交付的产品',
    point:
      '资料不足以判断当前瓶颈在哪个操作环节，也无法可靠估计能替使用者省下多少时间。',
    design:
      '尚缺少一份现有输入和理想结果的对照。没有可核实的结果标准，自动化容易把错误一起放大。',
    sample: '',
    audience,
    constraint: '现有材料不足以证明使用效果或付费意愿。',
    value: '',
  }
}
