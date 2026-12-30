// Label | Chinese retrieval phrases | English retrieval phrases | colloquial
// triggers. The last column recognizes a query without broadening retrieval.
type Concept = { label: string; terms: string[] }
const lexicon = `
实体零售|实体店 便利店 小卖部 零售店 杂货店 社区店 线下门店|retail store,convenience store,local retailer|小店 街边店 夫妻店 小摊 摆摊 摊主 菜摊 线下店 铺子
连锁门店巡检|巡店 巡检表 连锁店 门店巡查 店铺巡检|store inspection,retail audit,store operations|几家分店 多家门店 连锁门店
收银与交班|收银 交班 对班 交接班 收款机 收银台|point of sale,cash register,shift handover|收摊算账
会员复购|会员卡 储值卡 回头客 复购 老客召回 积分兑换|customer loyalty,repeat purchase,loyalty program|老客户不回来 老顾客
本地到店引流|同城引流 到店客流 到店转化 本地商户 门店获客 探店|foot traffic,local marketing,local business|店里没人 到店人数
团购核销|团购 团购券 到店核销 优惠券 核销码 社区团购|group buying,coupon redemption,group purchase|团长接龙
排队叫号|叫号 候位 排队取号 排队等位 排号|waitlist,virtual queue,queue management|排长队 排队太久
预约与改期|预约 约时间 预约时段 预约提醒 改期 爽约|appointment scheduling,appointments,calendar booking,no-show|约不到时间 预约撞车
美容与美发|理发店 美发 美甲 美睫 美容院 发型师 美妆店|beauty salon,hair salon,barber,nail salon|剪头发 做指甲
洗衣洗护|洗衣店 干洗 洗鞋 洗衣房 衣物护理|laundry,dry cleaning|送洗衣服
家政服务|家政 保洁 钟点工 上门清洁 家庭清洁 月嫂|home cleaning,housekeeping,domestic services|找阿姨 家里打扫
维修派单|维修工 上门维修 家电维修 报修 维修单 派工单 维修师傅|field service,repair service,maintenance requests|找师傅修 师傅派单
餐饮点单|餐厅 餐馆 饭店 点单 点餐 后厨 餐饮 菜单管理 餐位|restaurant,food ordering,restaurant management|小吃店 饭馆 餐饮店 餐饮业 餐饮门店 餐饮老板
外卖配送|外卖 骑手 外卖员 配送超时 送餐|food delivery,delivery driver,courier|送外卖 外送平台
咖啡茶饮|咖啡店 咖啡馆 咖啡豆 奶茶店 茶饮店 咖啡师|coffee shop,cafe,coffee roaster,bubble tea|奶茶配方 咖啡外卖 饮品店
烘焙与蛋糕|烘焙 蛋糕店 甜品店 面包店 私房蛋糕|bakery,baking,cake order|卖蛋糕 做面包
采购备餐|备餐 做饭 备菜 菜谱 食谱 食材 采购清单 买菜|meal planning,recipe,cooking,grocery list|吃什么 做菜 一日三餐
生鲜损耗|生鲜 食品保质期 临期 食材损耗 生鲜配送 蔬菜配送 鲜花保鲜|fresh produce,food waste,perishable,expiry date|蔬菜烂掉 水果店 临期食品
服装搭配|穿搭 服装店 衣橱 搭配师 试衣 衣柜 尺码推荐|wardrobe,fashion styling,outfit,virtual fitting|穿什么 服装搭配
婚礼婚庆|婚庆 婚礼 婚宴 喜帖 婚纱 筹婚|wedding planning,wedding,bridal|办酒席
摄影约拍|约拍 婚纱照 摄影师 写真 照相馆 选片|photographer,photo shoot,photography studio|帮人拍照
活动报名|报名表 签到 活动报名 活动组织 活动策划 票务 门票|event registration,event management,ticketing,check-in|搞活动 办活动 组织活动
体育场馆|球馆 订场 羽毛球场 球场 体育场馆 约球|court booking,sports venue,sports club|抢球场 约场地
健身私教|健身房 私教 健身教练 运动计划 健身 训练记录|fitness,personal trainer,workout,gym management|练肌肉 练力量
瑜伽舞蹈|瑜伽 普拉提 舞蹈培训 舞蹈室 舞蹈课|yoga,pilates,dance studio
跑步骑行|跑步 跑团 马拉松 骑行 骑车 自行车 配速|running tracker,cycling,marathon,bicycle|晨跑 夜跑
徒步登山|徒步 登山 爬山 越野跑 山路轨迹 徒步路线|hiking,trail map,trekking,backpacking|走野路
露营户外|露营 营地 野营 野餐 户外装备 帐篷|camping,campsite,outdoor gear
钓鱼与渔获|垂钓 鱼获 钓点 路亚 渔具|fishing,angling,fishing spot|去钓鱼 钓鱼爱好者 钓鱼佬
宠物日常|宠物 宠物店 养猫 养狗 猫咪 狗狗 猫砂 猫粮 狗粮 铲屎官|pet care,pet,dog,cat|我家猫 我家狗 小狗 小猫
宠物寄养|宠物寄养 遛狗 上门喂猫 宠物托管 宠物保姆 代喂|pet sitting,pet boarding,dog walking,pet sitter|猫没人喂 狗没人遛 寄养 托猫 托狗 宠物店寄存 宠物酒店
宠物健康|宠物医院 兽医 宠物健康 宠物疫苗 宠物医疗|veterinary,animal hospital,pet health,vet clinic|猫生病 狗生病
寻找走失宠物|寻宠 寻猫 寻狗 宠物走失 走失宠物|lost pet,pet tracker,missing dog|猫跑丢 找不到猫 狗跑丢
农田种植|农业 农田 农场 种植户 农户 农民 作物 种地 大棚|agriculture,farming,farmer,crop|种菜 种粮 菜农 农田种植 种水稻 种玉米
果园园艺|果园 果农 园艺 盆栽 养花 花卉 种花 苗木|orchard,gardening,plant care,nursery plants
灌溉与墒情|灌溉 滴灌 土壤湿度 墒情 农田用水|irrigation,soil moisture,water management
病虫害观察|病虫害 农作物病害 虫情 植物病害|plant disease,pest monitoring,crop health
畜牧养殖|养殖场 畜牧 养猪 养牛 养羊 养鸡 养殖户 奶牛|livestock,poultry,dairy farm,cattle
水产养殖|水产养殖 鱼塘 养虾 养鱼 渔场|aquaculture,fish farm,shrimp farming
农产品销售|农产品 土特产 农货 产销对接 农村电商 助农 农贸市场|farmers market,farm produce,agricultural marketplace|卖水果 卖菜 卖农货 农产品滞销
出行路线|通勤 出行 路况 行车路线 公交 地铁 换乘 公共交通|public transit,commute,route planner,transportation|怎么坐车 坐公交 上下班堵车
停车与充电|停车场 停车位 找车位 停车费 充电桩 新能源车充电|parking,ev charging,charging station|停车难
汽车养护|汽车维修 汽修 汽车保养 洗车 修车 车险|auto repair,car maintenance,car wash|保养车
车队调度|车队 货车司机 网约车 车辆调度 用车管理 司机派单|fleet management,dispatch,trucking,ride sharing
旅行规划|旅行 旅游 自由行 出游 行程规划 旅游攻略 跟团游 景点|travel,itinerary,trip planner,tourism|一家人出游 周末去哪 旅游路线
住宿预订|酒店 客栈 旅馆 青旅 订房 酒店预订|hotel booking,hotel,hospitality,lodging|订酒店
民宿短租|民宿 短租 房态 房客 民宿房东|vacation rental,short term rental,airbnb|民宿排期
机票与签证|机票 航班 签证 机场 候机 中转航班|flight booking,airfare,visa application,flight tracker
本地导览|同城游 城市漫步 周边游 自助导览 景区 本地向导 导游|city guide,walking tour,local guide,sightseeing|本地好玩
地图与定位|地图 经纬度 地理位置 地址定位 地图标注 位置共享|mapping,geolocation,maps,geocoding
天气预报|天气预报 气象 天气 降雨量 暴雨预警 温度预报|weather forecast,weather alerts,meteorology
租房找房|租房 找房 房源 租客 房租 合租 看房|apartment rental,home rental,renters,housing|出租房 找室友
物业与收租|物业 收租 租约 业主 房东 小区管理 房屋管理|property management,landlord,tenant,rent collection
买房交易|买房 卖房 二手房 房产中介 房价 房贷|real estate,home buying,mortgage,real estate agent
装修施工|装修 工地 施工 施工图 装修报价 监理 建筑工程|construction,home renovation,contractor,building site
家居收纳|家居 收纳 家具 家装 户型 室内设计 软装|interior design,furniture,home organization|整理房间
搬家与转运|搬家 搬运 搬迁 打包行李|moving service,relocation,packing list
二手交易|二手交易 闲置 闲鱼 二手市场 二手商品 回收旧物|secondhand,resale,used goods,recommerce|卖二手 出二手
网店商品上架|网店 电商 上架 商品表 商品信息 商品资料 货号 选品 上新 淘宝 京东 拼多多|ecommerce,shopify,product listing,online store,sku|货品表 开网店
跨境电商|跨境电商 跨境卖家 亚马逊卖家 亚马逊店铺 独立站 海外电商 跨境平台|cross-border ecommerce,amazon seller,shopify,etsy,ebay|跨境开店
外贸获客|外贸 出口商 海外客户 外贸客户 海外买家 出海获客 开发信 外贸询盘|international trade,exporter,overseas clients,export sales|海外获客
产品出海|产品出海 应用出海 出海产品 全球化 海外市场 海外推广 出海|international expansion,global launch,global markets,localization
商品评价|差评 买家秀 评价回复 用户评价 店铺评分 好评率 评论分析|product reviews,customer reviews,review management|回差评
订单履约|订单管理 订单跟踪 发货 打单 配货 拣货 漏单 订单处理|order management,order fulfillment,order tracking|接到订单 订单太多 订单积压 忘记发货 订单漏发
退换售后|退货 退款 售后 换货 退换货 退单 客诉|returns management,refund,after-sales,customer complaints
库存补货|库存 盘点 库存预警 盘库 缺货 补货 断货 滞销 积压 进销存|inventory,stockout,restock,stock management|没货了 货卖完
供应商采购|供应商 供货商 采购 供货 导购选品 批发 进货 询价 比价|procurement,supplier,sourcing,wholesale|拿货 采购商
快递物流|快递 物流 运单 包裹 货运 配送 跟踪单号 快递单|logistics,shipping,courier,package tracking,freight
仓储与仓库|仓库 仓储 入库 出库 货架 仓管|warehouse,warehouse management,warehousing|出租房 找室友
国际物流与报关|报关 清关 国际物流 海运 空运 货代 关税 跨境物流|customs clearance,freight forwarding,international shipping
价格监测|监控价格 降价提醒 比价 价格监控 价格追踪 历史价格|price tracking,price alert,price comparison,price monitoring
报价与估价|报价单 估价 工时报价 服务报价 报价模板 报价 预算单|quotation,cost estimation,project quote,quoting
客户跟进|客户管理 商机 跟单 潜客 客户跟进 销售线索 成交率 跟进客户 意向客户|crm,sales leads,sales pipeline,prospecting
客户服务|客服 工单 咨询回复 常见问题 自动回复 客服话术 智能客服|customer support,helpdesk,support ticket,customer service|回复买家 回复顾客
首次获客|首单 第一位客户 首批用户 付费客户 找客户 接单 第一单 获客 首个客户|first customers,customer acquisition,first sale,first users|第一个客户 第一批客户 第一笔订单 第一个付费 第一批付费 首位付费 找不到客源 找不到客户 怎么获客 不会获客
创业需求验证|创业想法 创业点子 副业 需求验证 用户访谈 客户访谈 验证需求 市场验证|idea validation,customer discovery,customer interviews,side project|做什么生意 想创业 副业赚钱 怎么开始创业
定价与订阅|定价 订阅制 订阅价格 价格策略 收费方式 会员套餐 付费意愿|pricing,subscription model,willingness to pay,monetization|收多少钱 怎么收费
用户流失|客户流失 用户流失 留存率 用户留存 续费率 取消订阅|customer retention,churn,subscription cancellation
用户反馈|用户反馈 意见反馈 客户反馈 反馈收集 问卷 满意度|user feedback,survey,customer feedback,nps
广告投放|广告投放 广告文案 投流 营销推广 广告素材 广告费|advertising,ad campaign,ad spend,digital marketing
搜索优化|搜索排名 搜索优化 搜索引擎优化 关键词排名 网站排名|seo,search engine optimization,keyword research
网站转化|落地页 着陆页 转化率 注册转化 访问转化 引导注册|landing page,conversion rate,user onboarding,conversion optimization
社群运营|社群 社群运营 交流群 微信群 群管理 群聊管理 社区运营|community management,group chat,online community
展会与名片|展会 参展 名片 展览会 展位 参会者|trade show,business cards,conference networking
内容选题|选题 灵感库 选题库 选题策划 内容日历 爆款分析|content planning,editorial calendar,content ideas
公众号排版|公众号 微信排版 公众号排版 推文排版 微信图文 文章排版|wechat official account,article formatting,typesetting
短视频运营|短视频 抖音 快手 视频号 短剧 竖屏视频 短视频脚本|short video,tiktok,youtube shorts,reels
社交内容|小红书 种草笔记 自媒体 社媒 社交媒体 图文笔记 内容博主 社交账号|social media,content creator,social post,influencer
直播带货|直播带货 直播间 直播电商 带货主播 直播脚本|live commerce,live shopping,livestream shopping
直播互动|直播 弹幕 主播 推流 直播回放|livestream,live streaming,twitch
视频剪辑|视频编辑 剪辑 视频制作 剪视频 粗剪 分镜 视频片段 切片|video editing,video editor,video clips,storyboard|剪片子
字幕制作|字幕 双语字幕 字幕翻译 字幕时间轴|subtitle,captions,subtitling
音频转写|转写 录音转文字 语音转文字 语音识别 转录 听写 录音整理|transcription,speech to text,speech recognition|录音转文本 录音变文字
播客制作|播客 长音频 电台 播客章节 访谈节目|podcast,audio chapters,show notes
配音朗读|配音 文字转语音 文本转语音 语音合成 旁白 有声书|text to speech,voiceover,speech synthesis,audiobook
音频处理|音频处理 降噪 录音棚 音频编辑 混音 音轨 音频剪辑|audio editing,noise reduction,audio processing
音乐创作|音乐 创作歌曲 歌词 曲谱 作曲 乐谱 吉他 钢琴 乐器|music,songwriting,sheet music,composition tool
图像设计|平面设计 海报 设计素材 排版设计 封面图 宣传图 设计师 配色|graphic design,poster design,color palette,design assets
照片后期|图片处理 修图 美图 照片编辑 抠图 去背景 换背景 图片压缩|image editing,photo editing,remove background,image compression
照片归档|照片 图库 相册 图片管理 照片分类 归档照片 照片整理|photo library,photo management,photo album,gallery
插画绘画|绘画 插画 画师 漫画 绘图板 手绘 素描|illustration,drawing,digital art,comics
图标与品牌|商标 品牌设计 标志设计 图标设计 企业标识|logo,brand identity,icon design,branding
原型与界面|原型设计 交互设计 界面设计 用户体验 网页设计 原型图 线框图|figma,prototyping,ui design,ux design,wireframe
三维建模|三维建模 3d建模 3d打印 3d模型 渲染器 材质球|3d printing,3d modeling,3d rendering,blender
写作编辑|写作 文稿 写文章 文案 软文 改写 校对 润色 错别字|writing,copywriting,proofreading,editorial
阅读订阅|周刊 订阅源 资讯聚合 电子报 新闻简报 信息过载 信息筛选|newsletter,rss,news aggregator,content curation
图书阅读|电子书 阅读器 读书笔记 书单 藏书 图书馆 书店|ebook,reading list,library management,bookstore
多语翻译|翻译 译文 多语言 本地化 术语库 译稿|translation,translator,localization,multilingual
职场会议|开会 会议 纪要 会议记录 会后跟进 例会 周会|meeting,meeting notes,meeting minutes
职场沟通|职场沟通 工作反馈 向上沟通 跨部门 同事沟通 职场冲突|workplace communication,employee feedback,workplace conflict
项目进度|项目管理 进度跟踪 任务分配 项目排期 里程碑 甘特图 项目延期|project management,task tracking,project planning
日程提醒|日程 日历 待办 待办事项 提醒事项 时间管理 番茄钟 任务提醒|calendar,todo list,task manager,reminders
排班考勤|排班 倒班 值班 考勤 打卡记录 请假管理 工时统计|shift planning,workforce scheduling,time tracking,attendance
周报汇报|周报 月报 日报 工作汇报 工作总结 进度报告|weekly report,status update,progress report
演示与提案|演示文稿 幻灯片 路演稿 商业计划书 汇报材料 提案|ppt,presentation,pitch deck,slides
表格处理|表格 数据清洗 合并表 拆分表 电子表格 透视表 函数公式|spreadsheet,excel,csv,data cleaning|手填表格
识别与录入|扫描件 文字识别 识别表格 数据录入 手工录入 票据识别 送货单 纸质单据|ocr,data entry,document extraction,document scanning|图片转文字 图片转表格 手抄数据 抄单
文档处理|文档转换 格式转换 批量转换 合并文档 文档比较 文档格式 文档排版|pdf,document conversion,document processing,word document
资料归档|归档 文件整理 文件管理 文件分类 附件管理 批量重命名|file management,file organizer,batch rename
云盘备份|云盘 网盘 云存储 文件同步 文件共享 备份 恢复文件|cloud storage,file sharing,file sync,backup
笔记知识管理|笔记 知识库 知识管理 文档检索 资料检索 笔记整理 笔记搜索|note taking,knowledge base,knowledge management,document search
收藏与书签|收藏夹 书签 稍后读 网址收藏 收藏链接|bookmark,read later,link management
邮箱管理|收件箱 邮箱 邮件 群发邮件 电子邮件|email,inbox,gmail,mailbox
企业审批|审批 报批 用印 审核流程 审批流程|approval workflow,approval process
开票报销|发票 开票 报销 凭证 票据 差旅费 出差报销|invoice,expense report,receipt,expense management
财务对账|对账 财务 账目 会计 记账 账单 收支记账 账本|accounting,bookkeeping,reconciliation,ledger
收款催款|回款 催款 应收账款 逾期付款 收款 付款提醒 账期|accounts receivable,payment reminder,billing,payment collection
工资人事|工资条 工资核算 人力资源 薪资 发薪 薪酬 社保 人事管理|payroll,human resources,employee benefits
合同管理|合同 条款审核 电子签名 电子签章 协议审查|contract management,legal documents,e-signature,contract review
求职简历|简历 求职 找工作 投简历 投递 应聘 跳槽 岗位筛选|resume,job search,job application,career
面试准备|面试 模拟面试 面试题 笔试 群面|interview,interview preparation,mock interview
招聘筛选|招聘 招人 候选人 猎头 人才筛选 简历筛选|recruiting,hiring,applicant tracking,talent acquisition
员工培训|新员工 入职 员工培训 岗前培训 带教 岗位培训|employee training,employee onboarding,training program
绩效管理|绩效 绩效考核 目标管理 绩效评估|performance review,performance management,okr
家教辅导|家教 补习 辅导作业 一对一辅导 课外辅导|tutoring,private tutor,homework help
备课教学|教师 老师 备课 教案 课件 教学 课堂 教学设计|teacher,teaching,lesson plan,classroom
作业批改|批改 作业 错题 错题本 试卷 阅卷 题库 出题|grading,homework,worksheet,question bank
复习备考|备考 考试 刷题 复习 考研 高考 中考 资格考试|exam prep,test preparation,practice test,exam
记忆卡片|背单词 学单词 记单词 记忆卡 闪卡 背诵 间隔重复|flashcard,spaced repetition,anki,vocabulary
语言练习|英语 口语 外语 雅思 托福 英文客服 日语 语言学习|english learning,language learning,english tutor,pronunciation
科研文献|论文 科研 文献 文献综述 参考文献 学术期刊 研究生|academic research,research paper,literature review,citation
课程运营|网课 在线课程 线上课程 录播课 培训班 课程管理 排课|online course,course management,elearning,course creator
留学申请|留学 申请学校 留学申请 选校 申请文书|study abroad,college admissions,university application
家庭分工|家务 分担家务 家庭分工 家庭日程|household chores,family calendar,household management
育儿亲子|育儿 亲子 带娃 哄睡 家庭教育 幼儿 睡前故事 母婴|parenting,childcare,toddler,baby care
家校互动|家校 班级群 家长群 家长会 班主任|parent teacher,school communication,classroom communication
长辈照护|养老 老人照护 居家照护 照顾老人 陪护 长者 独居老人|eldercare,senior care,caregiving,elderly care
家庭沟通|家庭沟通 代际 亲子沟通 家庭关系 亲人沟通 家庭矛盾|family communication,intergenerational,family relationships
口述与回忆|口述史 回忆录 家族史 家族故事 人生故事 家庭回忆|memoir,oral history,family history
伴侣关系|伴侣 夫妻 情侣 恋爱 婚姻沟通|couples,relationship communication,marriage
就医与陪诊|挂号 陪诊 复诊 门诊 医院预约 就医 看病|medical appointment,patient scheduling,clinic visit
健康记录|健康记录 健康管理 体检报告 血压记录 血糖记录 用药提醒 病历管理|health tracking,personal health record,medication reminder
睡眠管理|睡眠 失眠 入睡 睡眠记录|sleep tracking,sleep quality,insomnia
无障碍工具|无障碍 视障 听障 屏幕阅读器 读屏 助盲|accessibility,screen reader,visually impaired
公益服务|志愿者 志愿服务 公益组织 慈善 捐赠|nonprofit,volunteer,charity,donation
工厂生产|工厂 制造业 生产线 车间 排产 加工厂 制造商|manufacturing,factory,production line,production planning
生产质检|质检 品检 缺陷检测 质量检测 不良品 质量管理|quality control,visual inspection,defect detection
设备巡检|设备维护 设备保养 设备巡检 故障报修 设备监测|preventive maintenance,equipment monitoring,asset maintenance
硬件开发|硬件 电路板 嵌入式 单片机 电子元件 原型板|hardware,embedded systems,pcb,microcontroller
物联网|物联网 智能家居 传感器 智能设备|iot,smart home,sensor
机器人与无人机|机器人 无人机 机械臂 航拍|robotics,drone,robotic arm
能源管理|节能 能耗 用电量 电费 太阳能 光伏 储能|energy management,solar power,electricity usage,energy storage
垃圾回收|垃圾分类 废品回收 废弃物 可回收物|recycling,waste management
网页搭建|建站 网站搭建 搭建网站 网页制作 独立网站 创建网站 自助建站|website builder,web design,web hosting|做网站 搭网站
移动开发|安卓开发 应用开发 移动应用 手机应用 小程序开发 小程序|mobile app,ios app,android app,react native
代码协作|代码审查 代码评审 版本控制 代码托管 合并请求|git,github,code review,pull request,version control
程序开发|编程 程序员 开发者 写代码 编程助手 代码生成 代码编辑器|coding,software developer,code editor,programming
软件测试|单元测试 自动化测试 回归测试 软件测试 测试用例 测试覆盖率|software testing,unit test,test automation,regression testing
故障排查|报错 故障排查 错误日志 调试 异常监控 崩溃日志|debugging,error tracking,observability,log management
部署运维|部署 上线发布 运维 容器化 云服务器 持续集成|deployment,devops,docker,kubernetes,cloud hosting
接口集成|接口对接 系统对接 接口文档 接口调用 接口集成|api,webhook,api integration,api documentation
数据库|数据库 数据表 数据仓库 结构化查询|database,sql,mysql,postgresql,data warehouse
数据分析|数据分析 数据可视化 仪表盘 数据看板 经营分析 用户行为分析|analytics,data visualization,dashboard,business intelligence
流程自动化|工作流 流程自动化 自动填表 批量操作 自动化办公 重复录入|workflow automation,automate workflows,robotic process automation|反复复制粘贴 重复填表 来回复制粘贴 自动化处理 人工复制 自动化操作
低代码工具|低代码 无代码 零代码 拖拽搭建|no-code,low-code,no code
管理后台|管理后台 后台管理 后台开发 后台系统 管理面板|admin panel,internal tools,admin dashboard
浏览器工具|浏览器插件 浏览器扩展 浏览器标签 标签页 书签栏|browser extension,chrome extension,tab management
桌面效率|剪贴板 快捷键 窗口管理 菜单栏 启动器|clipboard,window manager,keyboard shortcut,launcher
隐私保护|隐私保护 隐私泄露 数据脱敏 个人信息保护 隐私合规|privacy,data protection,redaction,anonymization
账号权限|权限管理 密码管理 单点登录 身份验证 账号安全 双重验证|authentication,password manager,access control,single sign-on
软件付费|软件订阅 软件授权 激活许可 应用内购买 订阅管理|saas billing,in-app purchase,software licensing
语言模型应用|大模型 模型调用 提示词 语言模型 模型评测|llm,language model,prompt engineering
智能体与助手|智能体 人工智能助手 智能助手 对话机器人 聊天机器人|ai agent,ai assistant,chatbot,copilot
语义检索|语义搜索 语义检索 向量检索 检索增强 向量数据库|semantic search,vector database,retrieval augmented generation
图片生成|生图 文生图 图片生成 图像生成 绘图模型|image generation,text to image,ai art
游戏开发|游戏开发 独立游戏 游戏引擎 游戏设计 关卡设计|game development,indie game,game design,game engine
桌游益智|桌游 棋类 解谜 拼图 卡牌游戏 益智游戏|board game,card game,puzzle game
客服知识库|客服问答 客服知识库 帮助中心 自助问答 商品问答|knowledge base,help center,faq
`
function normalize(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‐‑–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}
function matcher(word: string) {
  const escaped = word
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/[ -]+/g, '[ -]+')
  const suffix = /^[a-z].*[a-rt-z]$/.test(word) ? 's?' : ''
  return /^[\da-z]/.test(word)
    ? new RegExp('(?:^|[^a-z0-9])(' + escaped + suffix + ')(?![a-z0-9])')
    : null
}
const entries = lexicon
  .trim()
  .split('\n')
  .map((line) => {
    const [label, cn, en, triggers = ''] = line.split('|')
    const terms = Array.from(
      new Set(
        [...cn.split(' '), ...en.split(',')].map(normalize).filter(Boolean),
      ),
    )
    const signals = Array.from(
      new Set([
        ...terms,
        normalize(label),
        ...triggers.split(' ').filter(Boolean),
      ]),
    ).map((word) => ({ word, re: matcher(word) }))
    return { item: { label, terms }, signals }
  })
export const vocabulary: Concept[] = entries.map((e) => e.item)
export function concepts(q: string): Concept[] {
  const text = normalize(q).replace(
    /(?:并非|不是|排除|不考虑|不想做|不涉及)[^，。；,;]{1,36}?(?:而是|只想|[，。,;；])/g,
    ' ',
  )
  if (!text) return []
  const hits: { item: Concept; score: number; at: number }[] = []
  for (const { item, signals } of entries) {
    let longest = 0,
      at = Infinity,
      count = 0
    for (const { word, re } of signals) {
      const index = re ? text.search(re) : text.indexOf(word)
      if (index < 0) continue
      // Avoid ambiguous words when they occur inside an unrelated compound.
      if (word === '投递' && !/简历|岗位|求职|职位|招聘/.test(text)) continue
      if (word === '盘点' && !/货|仓|库存|门店|商店|商品/.test(text)) continue
      if (word === '切片' && !/视频|直播|录播|播客/.test(text)) continue
      if (
        word === '上新' &&
        !/商品|货|上新款|电商|上架|店|销售|商家/.test(text)
      )
        continue
      if (word === '出海' && /出海钓|渔船|海钓|帆船/.test(text)) continue
      if (word === '寄养' && !/宠物|猫|狗|犬|兔子|鹦鹉/.test(text)) continue
      if (
        word === '接单' &&
        !/想接单|如何接单|怎么接单|哪里接单|找不到|接不到|首单|新手|兼职|接单平台/.test(
          text,
        )
      )
        continue
      if (word === '小店' && /网店|小红书|抖音|淘宝|微信小店/.test(text))
        continue
      if (word === '生图' && /学生图|卫生图|医生图|人生图|花生图/.test(text))
        continue
      if (
        word === 'knowledge base' &&
        !/help ?desk|customer|support|faq/.test(text) &&
        item.label === '客服知识库'
      )
        continue
      if (
        word === '机器人' &&
        /聊天机器人|客服机器人|对话机器人/.test(text) &&
        !/机械|硬件|实体/.test(text)
      )
        continue
      if (
        word === '笔记' &&
        /种草笔记|小红书笔记|笔记本电脑/.test(text) &&
        !/收藏|归档|知识|整理/.test(text)
      )
        continue
      if (word === '打卡记录' && !/考勤|上班|班次|员工|出勤/.test(text))
        continue
      longest = Math.max(longest, Math.min(8, word.length))
      at = Math.min(at, index)
      count++
    }
    if (count) hits.push({ item, score: longest + Math.min(4, count - 1), at })
  }
  return hits
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .map((h) => h.item)
}
