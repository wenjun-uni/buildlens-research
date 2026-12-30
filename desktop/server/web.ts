import { vocabulary } from '../src/concepts'
// Only these public phrases may leave the machine for discovery.
// No text supplied by the user is interpolated into a search or URL.
const subjects: Record<string, [string, string, RegExp]> = {
  文件定稿确认: [
    'file approvals',
    'document version control',
    /file|document|approval/i,
  ],
  教学视频章节与时间戳: [
    'video chapters',
    'video timestamps',
    /video|chapters|timestamp/i,
  ],
  门店选码问答: ['size chart', 'clothing sizes', /size chart|sizing/i],
  论文翻译与引文核对: [
    'citation manager',
    'academic translation',
    /citation|paper|academic/i,
  ],
  访谈转写与纪要: [
    'interview transcription',
    'speech transcription',
    /speech|transcri/i,
  ],
  多地址路线规划: [
    'multi stop routes',
    'route optimization',
    /route|multi.stop/i,
  ],
  family: [
    'family conversation',
    'communication adult children parents',
    /family|parents|intergenerational|families/i,
  ],
  memoir: [
    'family memories',
    'family storytelling memories',
    /memory|famil|memor|story/i,
  ],
  elderly: [
    'senior care',
    'caregiving older parents',
    /older|elder|caregiv|senior/i,
  ],
  parenting: [
    'parent child',
    'family parenting children',
    /parent|children|child/i,
  ],
  couple: [
    'couples conversation',
    'communication romantic partners',
    /couple|relationship|partner/i,
  ],
  work: ['team feedback', 'workplace feedback', /workplace|team|feedback/i],
  'catalog-cleanup': [
    'product csv',
    'ecommerce product catalog',
    /ecommerce|shopify|product catalog|inventory|csv/i,
  ],
  'scan-tables': [
    'receipt scanner',
    'invoice OCR',
    /invoice|receipt|ocr|scan/i,
  ],
  'niche-jobs': ['job board', 'job search', /job|resume|hiring/i],
  'recipe-prep': ['meal planning', 'recipe planning', /meal|recipe|food/i],
  'review-cards': [
    'flash cards',
    'spaced repetition',
    /flash.?card|repetition|vocabulary/i,
  ],
  'rental-calendar': [
    'rental calendar',
    'rental management',
    /rental|property|airbnb/i,
  ],
  'typing-terms': ['vocabulary', 'vocabulary learning', /vocabulary|spelling/i],
  'store-followup': [
    'retail checklist',
    'retail store audit',
    /retail|store audit|checklist/i,
  ],
  'stock-watch': [
    'stock alerts inventory',
    'inventory management',
    /inventor|restock|stock alert/i,
  ],
  'photo-search': ['photo organizer', 'image retrieval', /photo|retrieval/i],
  'notes-reuse': [
    'knowledge base',
    'personal knowledge management',
    /note|knowledge/i,
  ],
  'podcast-index': [
    'podcast transcript',
    'podcast transcription',
    /podcast|transcri/i,
  ],
  'wechat-layout': [
    'markdown editor',
    'typography publishing',
    /markdown|typography|publish/i,
  ],
  'weekly-curation': ['newsletter', 'news recommendation', /newsletter|curat/i],
  'city-worksheet': ['coworking', 'coworking spaces', /cowork|co-work/i],
  'admin-kit': [
    'admin dashboard',
    'low code development',
    /dashboard|low.code/i,
  ],
  'tool-maintenance': [
    'software subscriptions',
    'software maintenance',
    /software|subscription/i,
  ],
  'idea-review': [
    'idea validation',
    'customer discovery startups',
    /validat|customer discovery/i,
  ],
  first: [
    'first customers',
    'first customers startups',
    /first (?:paying )?customer|startup customer/i,
  ],
  pet: ['pet care', 'pet owners', /pet|cats?|dogs?/i],
  meeting: ['meeting notes', 'meeting transcription', /meeting|transcri/i],
  trip: ['trip planner', 'travel itinerary', /trip|travel|itinerary/i],
  sales: ['small business CRM', 'lead management', /crm|sales lead/i],
}
for (const c of vocabulary) {
  const en = c.terms.filter((t) => /^[a-z0-9 -]{3,48}$/i.test(t))
  if (en.length)
    subjects[c.label] = [
      en[0],
      en.slice(0, 2).join(' '),
      new RegExp(en.join('|'), 'i'),
    ]
}
const cache = new Map<string, { until: number; task: Promise<any> }>()
async function query(id: string) {
  const [term, paper, filter] = subjects[id]
  const get = async (url: string) => {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(6500),
      redirect: 'error',
      headers: {
        accept: 'application/json',
        'user-agent': 'BuildLens/2.0 (local research)',
      },
    })
    if (!r.ok) throw Error()
    const text = await r.text()
    if (text.length > 1700000) throw Error()
    return JSON.parse(text)
  }
  const a = encodeURIComponent(term),
    b = encodeURIComponent(paper)
  const sources = ['App Store', 'Hacker News', 'Crossref']
  const results = await Promise.allSettled([
    get(
      'https://itunes.apple.com/search?term=' +
        a +
        '&country=us&entity=software&limit=12',
    ).then((x) =>
      x.results.map((v: any) => ({
        id: 'app-' + v.trackId,
        name: v.trackName,
        url: 'https://apps.apple.com/us/app/id' + v.trackId,
        desc: String(v.description || '')
          .replace(/\s+/g, ' ')
          .slice(0, 153),
        kind: 'case',
      })),
    ),
    get(
      'https://hn.algolia.com/api/v1/search?tags=story&query=' +
        a +
        '&hitsPerPage=20',
    ).then((x) =>
      x.hits.map((v: any) => ({
        id: 'hn-' + v.objectID,
        name: v.title,
        url: 'https://news.ycombinator.com/item?id=' + v.objectID,
        desc: v.title,
        kind: 'voice',
      })),
    ),
    get(
      'https://api.crossref.org/works?query.title=' +
        b +
        '&rows=7&select=title,DOI,published',
    ).then((x) =>
      x.message.items
        .filter((v: any) => /^10\.\d{4,9}\/[-_.;()\/:a-z0-9]+$/i.test(v.DOI))
        .map((v: any) => ({
          id: 'doi-' + Buffer.from(v.DOI).toString('base64url').slice(0, 65),
          name: v.title?.[0],
          desc: v.title?.[0],
          url: 'https://doi.org/' + v.DOI,
          kind: 'research',
        })),
    ),
  ])
  const entries: any[] = []
  results.forEach((x, i) => {
    if (x.status !== 'fulfilled') return
    for (const r of x.value
      .filter(
        (v: any) =>
          v.name &&
          v.desc &&
          v.name.length < 160 &&
          filter.test(v.name + ' ' + v.desc) &&
          !/[<>]/.test(v.name) &&
          !/(?:angular|react native|parent process|html tag|parental control|tracking|family locator)/i.test(
            v.name + ' ' + v.desc,
          ),
      )
      .slice(0, 5)) {
      entries.push({
        ...r,
        source: sources[i],
        group: '在线补充',
        region: '海外',
        category: i === 0 ? '应用商店' : i === 1 ? '社区发言' : '研究题录',
        limit:
          i === 0
            ? '商店简介由开发者提供，需回看原页验证功能。'
            : '只核对标题匹配，未读取全文，不据此推断结论。',
        topic: id,
        tags: '',
        web: true,
      })
    }
  })
  return {
    entries,
    queries: [term, paper],
    ok: sources.filter((_, i) => results[i].status === 'fulfilled'),
  }
}
export function online(id: string) {
  if (!Object.hasOwn(subjects, id))
    return Promise.resolve({ entries: [], queries: [], ok: [] })
  const hit = cache.get(id)
  if (hit && hit.until > Date.now()) return hit.task
  const task = query(id)
  cache.set(id, { until: Date.now() + 600000, task })
  return task
}
