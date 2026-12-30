// 仅当问题同时说清场景与动作时，要求候选的名称、简介具备这两种证据。
// 输入侧可识别口语描述，候选侧要求具体功能，不能只因共享一个名词就入选。
type Focus = { label: string; domain: RegExp; task: RegExp; exclude?: RegExp }
type Rule = { context: RegExp; action: RegExp; result: Focus }

function rule(
  label: string,
  context: RegExp,
  action: RegExp,
  domain: RegExp,
  task: RegExp,
  exclude?: RegExp,
): Rule {
  return {
    context,
    action,
    result: exclude
      ? { label, domain, task, exclude }
      : { label, domain, task },
  }
}

const food =
  /餐饮|餐厅|食堂|饭店|后厨|小吃店|奶茶店|咖啡店|面馆|烘焙|糕点|面包店|甜品店|食材|冻品|生鲜|鲜肉|奶油|食品|蔬果|果蔬|菜市场|副食品|熟食|冰箱|保鲜|餐馆|restaurant|grocer|perishable|bakery/i
const foodProject =
  /餐饮|餐厅|后厨|食材|食品|生鲜|蔬果|果蔬|商超|超市|冷链|保鲜|冰箱|烘焙|\b(?:restaurants?|food|grocer\w*|baker\w*|supermarkets?|kitchens?|perishables?|fresh produce)\b/i
const animal =
  /宠物|毛孩|爱犬|猫咪|小猫|小狗|狗狗|遛狗|养[猫狗]|[猫狗](?:粮|砂|舍|窝|走丢|丢了)|我家[猫狗]|喂[猫狗]|\b(?:dogs?|cats?|pets?|puppies|puppy|kittens?)\b/i
const travel =
  /旅行|旅游|行程|出游|游玩|游览|自驾游|景点|出境游|景区|打卡点|度假|\b(?:trips?|travel|tourism|itinerary|itineraries)\b/i
const lessons =
  /家教|培训班|补习班|教培|排课|课程表|课时|老师|教师|教室|校区|辅导班|课表|学生|学员|tutor|school/i
const trade =
  /外贸|出口商|进出口|跨境|做出口|出口业务|海外买家|境外客户|国外(?:客户|买家|公司)|海关|进口商|国际贸易|报关|\b(?:customs|exporters?|importers?)\b/i
const meeting =
  /会议|例会|会后|开(?:完|过|完了)?会|散会|会开完|晨会|周会|视频会|会谈|碰头会|线上会|\bmeetings?\b/i
const scheduling =
  /排班|排课|排期|派单|调度|派工|改期|改时间|调课|约课|撞期|撞车|约重|时间(?:冲突|重叠)|同一时段|轮班|换班|班次|值班表|工时安排|班表|调班|调休|谁.{0,5}有空|schedul|dispatch|roster/i
const receipts =
  /票据|发票|收据|报销单|小票|单据|送货单|对账单|账单|invoice|receipt/i

// 特定子场景优先。比如餐饮的临期管理与销量补货分开处理。
const rules: Rule[] = [
  rule(
    '文件定稿确认',
    /打印|印刷|文件|文档|合同|稿件|出图|海报|设计稿|版本|定稿|附件|签字|样稿|file|document/i,
    /确认(?:打印|交付|发出|使用)?(?:最后|最终|版本|稿|印刷|文件)|错版|发错|错印|印错|版本.{0,7}(?:确认|混乱|搞混|错|对不上)|定稿|锁定版本|确认稿|审稿|签样|校样|final approval/i,
    /文件|设计稿|合同|印刷|打印|送审|图稿|文档|files?|documents?|proofing/i,
    /文件审批|文档审批|文件锁定|锁定文件|文档审阅|文件审阅|文档审校|稿件审校|定稿|确认版本|签样|file approval|document approval|online proofing/i,
    /代码|依赖包|软件版本|应用更新|自动更新|git repo|package manager/i,
  ),
  rule(
    '教学视频章节与时间戳',
    /视频|教程|录屏|在线课|网课|观众|录像|课程回放|教学片|录播|video|youtube/i,
    /时间戳|时间码|插入章节|分段|时间轴|章节|定位片段|跳转到|找片段|timestamp|chapters?/i,
    /视频|录播|录像|youtube|video/i,
    /时间戳|视频分段|章节|跳转.{0,8}时间码|定位.{0,8}时间码|timestamp|chapters?/i,
    /歌词|卡拉OK|擦掉|去字幕|去除|移除水印|去水印|remover/i,
  ),
  rule(
    '门店选码问答',
    /服装|童装|衣服|鞋店|顾客|问尺码|选码|穿多大|合身|衣长|胸围|裤长|size chart/i,
    /选码|尺码表|(?:问|客服|导购|回答|顾客|推荐|建议|自助|咨询|买).{0,9}(?:尺码|鞋码)|尺码.{0,12}(?:推荐|问答|回答|答好|建议|咨询|怎么选)|鞋码|穿多大|合身|量体|码数|试穿|尺寸对照|size chart/i,
    /服装|服饰|衣服|鞋码|选码|尺码|clothing|apparel|garment|shoe|fashion/i,
    /尺码表|尺码对照|尺码推荐|尺码信息|尺码建议|选码|量体|穿多大|尺寸表|size chart|size guide|size recommend|size fit|clothing size/i,
    /换装生图|虚拟模特|换脸/i,
  ),
  rule(
    '论文翻译与引文核对',
    /论文|文献|研究文章|学术期刊|研究论文|期刊|英语摘要|academic paper|research paper/i,
    /翻译|译文|中译|译成|译为|参考文献|引用|引文|出处|citation|translat/i,
    /论文|文献|学术|期刊|参考文献|paper|academic|citation|bibliograph/i,
    /翻译|译文|中译|文献引用|引用管理|参考文献|引用来源|引文|citation|bibliograph|translate|translation/i,
    /生成毕业论文|论文代写|降重|查重/,
  ),
  rule(
    '访谈转写与纪要',
    /录音|访谈|采访|音频|录制|语音|录音笔|录制的对话|audio|interview recording/i,
    /纪要|转文字|文字稿|整理成文字|转成.{0,6}文|转录|转写|逐字稿|说话人|分角色|transcri/i,
    /音频|音声|录音|语音|访谈|采访|audio|speech|recording|voice/i,
    /转写|转录|转文字|文字稿|逐字稿|转成文字|语音识别|transcri|speech.to.text/i,
    /歌词生成|字幕翻译器/,
  ),
  rule(
    '多地址路线规划',
    /出差|拜访|客户地址|多个地点|几个地点|多地|多个地址|多点|途经|多站|顺路|跑业务|送货|配送|走访|派送|地址.{0,8}串|multi.stop/i,
    /路线|路程|规划|顺序|顺路|路径|最短|串起来|少绕路|跑一趟|先去哪|route/i,
    /多站|多点|多地址|行车|拜访|路线|配送|路径规划|地图|route|routing|stops/i,
    /多站|多点|多地址|路线优化|路径优化|地址排序|最优路线|最短路线|途经点|route optimi|multi.stop|trip optimi/i,
    /旅游攻略|游戏攻略|网络路由|正则|铁路时刻/,
  ),

  rule(
    '食材保质期管理',
    food,
    /过期|到期|临期|保质|批次|先进先出|放坏|变质|快坏|保鲜期|expiry|expiration|shelf life/i,
    foodProject,
    /过期|临期|保质|到期提醒|批次管理|先进先出|食材损耗|避免浪费|expir(?:y|ation|e)|shelf.?life|best.before|spoilage|\bfifo\b/i,
  ),
  rule(
    '餐饮与生鲜补货',
    food,
    /补货|缺货|采购|存货|进货|进多|备货|备料|进销存|库存|盘点|盘库|断货|订货|用量预测|预测.{0,6}(?:销量|需求)|replenish|inventory|restock/i,
    foodProject,
    /补货|缺货|进销存|库存|进货|备货|采购|补仓|订货|盘点|进出库|销量预测|需求预测|replenish|restock|inventory|stock management|procurement|demand forecast/i,
  ),
  rule(
    '商品库存与补货',
    /仓库|仓储|库存|门店|商店|超市|商超|小卖部|便利店|零售|仓管|网店|仓库管理员|商品|零件|库房|sku\b/i,
    /缺货|补货|断货|安全库存|库存预警|积压|进销存|出入库|进出库|盘点|盘库|备货|订货|库存.{0,6}(?:管理|同步|不准)/,
    /进销存|库存|仓储|仓库|库房|库存预警|inventory|warehouse|stock management/i,
    /进销存|补货|出入库|仓库管理|库存|盘点|备货|进出库|库存预警|inventory|restock|replenish|stock management/i,
    /票务抢购|网页变化监控|网页监控/,
  ),
  rule(
    '作物病虫害识别',
    /农作物|庄稼|果园|大棚|果树|病虫害|菜苗|种植|叶片|叶子|田里|农田|农场|种菜|作物|蔬菜|crop disease|plant disease/i,
    /病虫害|病害|虫害|叶斑|烂根|害虫|查病|叶[子片].{0,12}(?:斑|发黄|虫)|[识辨]别.{0,8}(?:病|虫)|病因|disease|pest/i,
    /农作物|作物|农业|植物|果树|病虫害|农田|种植|农场|\b(?:plant|plants|agriculture|agricultural|crops?|farm\w*)\b/i,
    /病虫害|病害|虫害|害虫|病斑|植物诊断|\bpest (?:control|detection|monitoring|identification)\b|\bdisease (?:detection|identification|diagnosis|monitoring)/i,
    /番茄(?:钟|工作法)|图片裁剪|image crop|pest resistance/i,
  ),
  rule(
    '作文与作业批改',
    /作文|试卷|答卷|考卷|学生作业|作业本|批作业|班级|教师|老师|学生|essay|homework|teacher/i,
    /批改|改卷|阅卷|批作业|改.{0,5}作文|批阅|评分|作文.{0,8}(?:评语|纠错|反馈|语法)|grading|grade essays/i,
    /作文|作业|试卷|答卷|学生|教师|英语|语法|写作|\b(?:essays?|teachers?|educators?|students?|homework|assignments?|writing|grammar)\b/i,
    /批改|阅卷|判分|作文评分|作业反馈|语法纠错|修正.{0,6}语法|作文辅导|\bgrad(?:e|es|ing)\b|essay feedback|grammar check/i,
  ),
  rule(
    '教学排课与调课',
    lessons,
    scheduling,
    /家教|老师|教师|排课|教室|学生|课时|课程|课表|培训班|教培|tutor|school|classes|classroom|lessons/i,
    /排课|调课|约课|课表|课程安排|排班|调班|课时管理|schedul|timetable|lesson booking/i,
    /校园课表|高校教务|大学生课表|导入课表/,
  ),
  rule(
    '模拟面试',
    /面试|面谈求职|\binterview/i,
    /模拟|面试官|追问|练习|演练|答题|答不好|答不出|回答|陪练|口语|紧张|怎么答|mock|practice|coach/i,
    /面试|interview/i,
    /模拟|练习|预演|陪练|面试官|面试辅导|面试训练|面试准备|mock|practic|rehears|coach|simulat|interview prep/i,
  ),
  rule(
    '简历撰写与修改',
    /简历|履历|\bresume\b/i,
    /(?:写|改|优化|检查|诊断|美化|制作|调整|润色).{0,5}简历|简历.{0,8}(?:修改|改写|优化|润色|评分|排版|诊断|怎么写|模板|针对|适配)|resume (?:review|writing|builder)/i,
    /简历|履历|\bresumes?\b/i,
    /简历.{0,10}(?:优化|制作|生成|排版|编写|润色|改写|建议|诊断|编辑|模板|评分)|(?:制作|撰写|润色|生成|改写|修改|优化).{0,4}简历|resume (?:builder|review|writing|editor|template)|tailor.{0,12}resume/i,
    /筛选简历|简历筛选|候选人管理|简历库/,
  ),
  rule(
    '岗位检索与匹配',
    /求职|招聘|岗位|职位|找工作|实习|应届|找份工作|远程工作|job search|internship/i,
    /筛选|筛不|搜索|投递|查找|搜集|匹配|推荐|哪里找|找不到|找工作|找.{0,12}(?:岗|职位|实习|工作)|远程.{0,4}(?:工作|职位|岗位)|job search/i,
    /求职|招聘|职位|实习|岗位|远程工作|找工作|\b(?:jobs?|careers?|hiring|internships?|employment)\b/i,
    /筛选|岗位|职位|找工作|推荐.{0,4}工作|招聘平台|招聘网站|求职平台|求职网站|job (?:board|search|match|listing|platform)|find (?:a |your )?(?:jobs?|work)|internships?|job postings/i,
    /面试陪练|模拟面试|面试助手|简历模板|简历润色|面试官/,
  ),
  rule(
    '商务邮件起草与润色',
    /邮件|邮箱|商务信函|询盘|询价信|开发信|\be-?mails?\b/i,
    /改写|语气|礼貌|措辞|英文|写信|润色|草稿|回复|起草|拟稿|翻译|写.{0,6}邮件|draft|rewrit|compose|reply/i,
    /邮件|邮箱|商务英语|开发信|e-?mail|商务函件/i,
    /撰写|润色|改写|写作|回复|回信|拟稿|草稿|起草|写邮件|邮件编写|英文校对|商务翻译|邮件助手|draft|rewrit|compos|email assistant|write emails?|reply|email writing/i,
    /编程平台|学术论文|英文学术|临时邮箱|订阅比价|邮箱验证|邮箱注册|邮箱登录|邮箱验证码/,
  ),
  rule(
    '外贸客户开发与交易查询',
    trade,
    /获客|找客户|找买家|海外客户|采购商|进口过|进口记录|进口数据|采购记录|出货记录|海关数据|交易记录|客户开发|客户线索|开拓市场|经销商|买家名单|trade data|prospect/i,
    /外贸|国际贸易|海外.{0,5}客户|进出口|进口商|出口商|海关|贸易数据|跨境|customs|importers?|exporters?|global trade/i,
    /获客|开发客户|客户开发|采购商|买家|拓客|海关数据|进出口数据|客户线索|供应商搜索|贸易数据|交易记录|buyer|lead generation|trade data|trade intelligence|shipment data/i,
    /工具汇总|工具与网站|汇率换算|软件导航/,
  ),
  rule(
    '家政及上门派工',
    /上门|保洁|家政|清洁工|家电维修|维修师傅|钟点工|保姆|派工|服务人员|家装|安装师傅|field service|home service/i,
    scheduling,
    /上门|家政|保洁|现场服务|派工|服务工单|维修师傅|home services?|field service|cleaning services?|housekeep/i,
    /排班|预约|派工|派单|工单|路线规划|调度|排期|排程|预约管理|schedul|dispatch|route optimi[sz]|booking|work orders?/i,
  ),
  rule(
    '临时托育与家政服务',
    /孩子|宝宝|小孩|托育|保姆|家政|育儿嫂|钟点工|育儿阿姨|babysitt|childcare/i,
    /找.{0,12}(?:阿姨|保姆|钟点工|家政|育儿嫂)|照看|代看|代接送|临时带|托管|临托|雇用|雇佣|托育服务|请.{0,3}(?:保姆|阿姨)|babysitter/i,
    /家政|保姆|育儿嫂|托育|保育员|托管班|babysitt|childcare|child care|\bnanny\b/i,
    /上门|找保姆|预约|评价|简历|服务历史|筛选|中介|匹配|雇佣|托管|聘请|marketplace|booking|find|hire|reviews/i,
  ),
  rule(
    '薪资计算与发放',
    /员工|人事|工资|薪资|薪酬|工时|财务|payroll/i,
    /计薪|(?:算|核对|发放).{0,4}(?:工资|薪酬|薪资)|(?:工资|薪酬|薪资).{0,6}(?:核算|计算|发放|结算|条)|工资单|发薪|payroll/i,
    /薪资|薪酬|计薪|工资|发薪|\bpayroll\b/i,
    /计薪|工资单|工资条|算工资|薪酬管理|工资计算|薪资核算|发薪|工时结算|\bpayroll\b/i,
    /薪资对比|面试谈薪|工资行情|个税计算器/,
  ),
  rule(
    '员工排班与换班',
    /员工|店员|值班|排班|人员安排|轮班|交班|换班|护士|班次|倒班|班表|shift work|staff/i,
    scheduling,
    /员工|排班|班次|换班|考勤|值班|工时|调班|人力资源|workforce|employees?|staff|shifts?/i,
    /排班|换班|班次安排|调班|班表|值班表|轮班|排班表|schedul|shift (?:planning|management|swap)|roster/i,
  ),
  rule(
    '宠物走失与定位',
    animal,
    /走失|走丢|跑丢|跑掉|跑了|找不到.{0,4}(?:猫|狗|宠物|它)|寻[猫狗宠]|失踪|定位|追踪|跟踪|防丢|gps|lost pet/i,
    animal,
    /定位器|宠物定位|追踪器|实时定位|防走失|寻宠|走失|找回.{0,4}(?:猫|狗|宠物)|\bgps\b|(?:dog|cat|pet) (?:locator|tracker)|lost (?:pets?|dogs?|cats?)/i,
    /无追踪|不追踪|不跟踪|无跟踪|广告追踪|无定位|no tracking|免追踪|商品定位|品牌定位/i,
  ),
  rule(
    '宠物寄养与上门照料',
    animal,
    /寄养|代喂|代养|上门喂|帮忙喂|上门照顾|托管|找人.{0,5}(?:喂|照看|照顾|遛)|代遛|pet sitt|pet boarding/i,
    animal,
    /寄养|上门(?:喂|服务|照顾|照料)|宠物托管|宠物保姆|代喂|代遛|宠物酒店|pet sitting|pet sitters?|pet boarding|dog walkers?|dog walking|pet hotels?/i,
  ),
  rule(
    '机票价格与航班检索',
    /机票|航班|飞机票|航空票价|airfares?|flights?/i,
    /票价|比价|降价|便宜|低价|价格|折扣|特价|预订|订票|查票|买票|抢票|订机票|cheap|deals?|fare/i,
    /机票|航班|航空票务|flights?|airfares?/i,
    /票价|比价|降价|低价|查机票|机票查询|航班搜索|查航班|比票|折扣|机票预订|机票搜索|flight search|flight deals|flight prices|cheap flights|airfare alerts|fare tracking/i,
    /maritime|crew change|海员|海事安排/i,
  ),
  rule(
    '商品降价与到价提醒',
    /网购|商品|购物车|电商平台|想买|历史价格|购物网站|电子书/,
    /降价提醒|到价提醒|价格监控|监控价格|价格追踪|历史价格|降价.{0,8}(?:提醒|通知)/,
    /商品|电商|电子书|购物|比价|价格|\bproduct price/i,
    /降价提醒|到价提醒|价格监控|价格追踪|历史价格|价格走势|price (?:tracking|history|alerts?)|price drop/i,
    /机票|证券|期货|外汇/,
  ),
  rule(
    '旅行路线与日程安排',
    travel,
    /行程规划|旅游规划|路线|线路|打卡顺序|少走|顺路|日程安排|行程安排|排行程|安排行程|规划.{0,8}(?:游|行程)|itinerar|trip plann/i,
    travel,
    /行程规划|行程安排|安排行程|安排日程|逐日路线|规划.{0,8}(?:行程|路线)|路线规划|行程助手|旅游规划|自由行规划|路线推荐|trip plann|travel plann|itinerar|route plann/i,
    /路线重播|装备搭配|旅行视频|地图动画|旅行相机/,
  ),
  rule(
    '门店巡检与整改',
    /门店|连锁|分店|巡店|店长|店员|店铺|商超|卖场|retail/i,
    /巡检|巡店|整改|闭店检查|检查表|检查清单|巡查|稽核|店面检查|巡场|store audit/i,
    /巡店|门店|分店|连锁|店长|store|retail/i,
    /巡店|巡检|巡查|整改|门店检查|检查清单|稽核|inspection|checklist|store audit/i,
  ),
  rule(
    '门店排队与叫号',
    /店|理发|餐厅|诊所|银行|前台|柜台|顾客|门诊|客人|排队系统|salon|barbershop/i,
    /排队|叫号|取号|等位|排号|候位|过号|等太久|候诊|queue management/i,
    /排队|叫号|取号|候位|等位|预约|候诊|waitlist|queue|appointment/i,
    /叫号|取号|等位|排队系统|排队管理|排队预约|线上排队|手机排队|排号|候位|候诊|virtual queue|queue management|waitlist|waiting list/i,
    /任务队列|消息队列|排队内测|排队注册/,
  ),
  rule(
    '广告归因与转化分析',
    /营销|渠道|投流|广告|投放|引流|获客渠道|宣传|推广|campaign|marketing/i,
    /归因|效果|来源|哪个渠道|转化率|转化追踪|转化分析|带来.{0,5}(?:客户|订单|用户)|投入产出|广告回报|roi|roas|attribution/i,
    /营销|投放|广告|渠道|推广|电商|marketing|campaign|advertis|\bads\b/i,
    /归因|渠道分析|来源追踪|转化分析|转化跟踪|转化追踪|效果分析|投放分析|投入产出|广告回报|attribution|conversion tracking|conversion analytics|campaign analytics|roas/i,
    /电商工具库|工具合集/,
  ),
  rule(
    '视频与音频字幕翻译',
    /网课|字幕|直播|视频|录播|音频|外语电影|subtitles?/i,
    /双语字幕|字幕.{0,6}(?:翻译|中英|双语)|(?:翻译|中英).{0,6}字幕|实时翻译|字幕对照|subtitle translation/i,
    /字幕|视频|音频|网课|直播|subtitles?/i,
    /双语字幕|翻译字幕|字幕翻译|实时翻译|字幕.{0,10}(?:对照|多语种)|(?:多语种|多语言).{0,8}字幕|subtitle translation|translate subtitles/i,
  ),
  rule(
    '长视频剪辑与切片',
    /视频|直播|录像|访谈|录屏|录播|播客|live stream|video|podcast/i,
    /切片|剪辑|拆条|剪成|高光|片段|精华|拆成|拆出|截取|一键成片|自动剪|highlights?|video clips?/i,
    /视频|直播|录像|播客|剪辑|录播|video|stream|podcast/i,
    /切片|拆条|剪辑|精华片段|高光|片段提取|自动剪|长转短|切成|repurpos|video clips?|short clips?|clip maker|highlights?|video editor/i,
  ),
  rule(
    '销售跟进与客户管理',
    /客户|销售|商机|跟单|意向买家|线索|crm|sales leads/i,
    /跟进|回访|客户管理|商机管理|跟单|销售漏斗|客户关系|拜访记录|下次联系|crm|follow.up/i,
    /客户|销售|商机|意向买家|销售线索|\bleads?\b|\bsales\b|\bcrm\b/i,
    /跟进|客户管理|客户关系|回访|跟单|商机管理|销售管道|销售漏斗|客户档案|crm|follow.up|sales pipeline|lead management/i,
    /talent crm|recruiting|候选人管理|招聘管理/i,
  ),
  rule(
    '职场沟通与反馈练习',
    /同事|上司|下属|老板|领导|同僚|员工|团队|主管|经理|职场|workplace|coworker/i,
    /演练|沟通|当面.{0,6}反馈|话术|怎么说|怎么开口|如何开口|提意见|谈加薪|拒绝.{0,4}加班|意见不合|难开口|不好开口|提离职|谈薪|role.?play/i,
    /职场|企业|员工|同事|经理|团队|管理者|销售|领导力|workplace|employee|manager|teams?|sales/i,
    /对话演练|谈话演练|沟通演练|职场演练|角色演练|沟通练习|角色扮演|对话练习|沟通培训|反馈练习|模拟对话|沟通教练|陪练|情境练习|role.?play|conversation practice|communication coach/i,
  ),
  rule(
    '会议纪要与行动跟进',
    meeting,
    /纪要|总结|转录|转写|文字稿|录音|行动项|待办|谁负责|分派任务|会后.{0,8}(?:任务|跟进|负责)|会议记录|记笔记|做记录|minutes|meeting notes/i,
    meeting,
    /会议记录|纪要|转写|会议总结|会议笔记|录音整理|会议摘要|会议转录|记录会议|行动项|meeting notes|transcri|meeting summar|action items?/i,
  ),
  rule(
    '租住报修与物业维修',
    /租客|出租房|房东|租户|物业|小区|住户|公寓|tenant|landlord/i,
    /漏水|维修|报修|派修|工单|抢修|修理|修好|修缮|maintenance|repair/i,
    /物业|房屋|住宅|公寓|房东|租客|租户|住户|properties|property|residents?|rentals?|tenant/i,
    /维修|报修|抢修|修缮|工单|maintenance|repair|work orders?/i,
  ),
  rule(
    '短租房源与预订管理',
    /民宿|短租|度假屋|日租房|酒店|宾馆|客栈|旅馆|vacation rentals?|short.term rental/i,
    /日历同步|房态|撞单|超售|重复预订|订房冲突|重复订|订单同步|房源管理|预订管理|空房|档期|房间管理|排期|多平台.{0,8}(?:接单|管理|预订)/,
    /短租|民宿|酒店|客栈|度假屋|vacation rentals?|short.term rental|hotels?/i,
    /房态|预订管理|订单同步|日历同步|房源管理|渠道管理|预订系统|管理系统|property management|management platform|channel manager|reservation management|availability calendar/i,
  ),
  rule(
    '软件订阅与续费提醒',
    /软件|会员|付费服务|订阅|自动续费|subscription/i,
    /续费提醒|订阅管理|管理订阅|忘.{0,8}(?:取消|退订)|自动扣费|续费日期|到期通知|续订提醒|subscription management/i,
    /订阅|会员|续费|subscription/i,
    /订阅管理|管理.{0,6}订阅|续费提醒|订阅.{0,8}到期通知|subscription (?:tracker|management)|renewal reminder/i,
    /订阅读物|订阅资讯|邮件订阅列表|订阅源|订阅文章|订阅新闻|信息订阅|\brss\b|feed reader/i,
  ),
  rule(
    '票据识别与录入',
    receipts,
    /识别|录入|输入|抄录|手工.{0,4}敲|拍照|扫描|照片|提取|转成|转换|导出|转表|转 excel|ocr|extract|scan/i,
    /发票|单据|小票|报销|收据|票据|账单|receipt|invoice/i,
    /识别|提取|录入|扫描|转.{0,6}表格|转.{0,6}excel|结构化|\bocr\b|extract|capture|\bscan|digitiz/i,
    /报关单|装箱单生成/,
  ),
  rule(
    '播客章节与时间标记',
    /播客|音频节目|音频录制|有声书|podcast/i,
    /时间戳|时间标记|时间轴|章节|分章|时间码|节目笔记|时间点|show notes|timestamp|chapters/i,
    /播客|有声书|电台节目|音频节目|podcast|audiobooks?/i,
    /章节|时间戳|时间轴|时间标记|节目笔记|时间码|show notes|timestamp|chapters/i,
    /歌词|卡拉OK|配音字幕/i,
  ),
  rule(
    '文件检索与版本定位',
    /网盘|文档|文件夹|文件|合同|知识库|共享盘|资料库|云盘|documents?|files?/i,
    /找不到|找不出|找回|检索|搜索|搜不|查找|搜文件|找文件|定位.{0,4}(?:文件|文档)|哪个版本|版本管理|search|retriev/i,
    /文件|网盘|知识库|资料库|云盘|共享盘|文档|合同|documents?|files?|knowledge base/i,
    /检索|管理版本|查找|版本管理|版本控制|搜索|索引|文件查询|找文件|search|retriev|version control/i,
    /文件恢复|数据恢复|浏览器历史|合同风险|法条|法律研究|相册|图片搜索/,
  ),
]

export function focus(q: string): Focus | undefined {
  // 去掉明确排除的需求，保留“不知道”“找不到”等真实痛点。
  const query = q
    .normalize('NFKC')
    .replace(
      /(?:我?不想(?:做|要|用)|不需要|不考虑|并不是|不是要|排除)[^,。;!?！？\n]{1,55}?(?:而是|只想|[,。;!?！？\n]|$)/gu,
      ' ',
    )
    .trim()
  if (!query) return undefined
  return rules.find(
    ({ context, action }) => context.test(query) && action.test(query),
  )?.result
}
