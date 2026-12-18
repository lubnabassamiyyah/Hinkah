export type Category = 'مقهى' | 'مطعم' | 'خدمات جامعية'
export type Branch = string
export type PriceLevel = 1 | 2 | 3

export type Review = {
  id: string
  own?: boolean
  author: string
  overall: number
  tags: string[]
  text: string
  date: string
  helpful: number
  unhelpful?: number
  myVote?: 'like' | 'dislike' | null
  replies?: { id: string; author: string; date: string; text: string; likes: number; dislikes: number; myVote?: 'like' | 'dislike' | null }[]
}

export type Place = {
  id: string
  name: string
  category: Category
  branch: Branch
  imageUrl?: string
  building: string
  access: string
  priceLevel: PriceLevel
  description: string
  ratingCount: number
  avgRating: number | null
  reviews: Review[]
}

export const CATEGORIES: Category[] = ['مقهى', 'مطعم', 'خدمات جامعية']
export const BRANCHES: Branch[] = ['الزاهر', 'العابدية']
export const PRICE_LABELS: Record<PriceLevel, string> = { 1: 'منخفض', 2: 'متوسط', 3: 'مرتفع' }

export const TAG_OPTIONS = [
  'تجربة ممتازة',
  'جودة عالية',
  'خدمة سريعة',
  'تعامل متعاون',
  'مكان نظيف',
  'أسعار مناسبة',
  'أسعار مرتفعة',
  'وقت انتظار طويل',
  'المكان مزدحم',
  'خيارات متنوعة',
]

// بيانات واجهة محلية قديمة للاستخدام داخل العرض فقط؛ البيانات الحية تأتي من Supabase.
export const places: Place[] = [
  {
    id: 'barnz',
    name: 'بارنز',
    category: 'مقهى',
    branch: 'الزاهر',
    building: 'أمام بوابة الجوهرة',
    access: 'قريب من بوابة الجوهرة الرئيسية',
    priceLevel: 2,
    description: 'قهوة مختصة ومكان هادئ، ويُنصح بالزيارة في غير أوقات الذروة.',
    ratingCount: 124,
    avgRating: 8.7,
    reviews: [
      {
        id: 'r1',
        author: 'مستخدم من الجامعة',
        overall: 10,
        tags: ['تجربة ممتازة', 'مكان نظيف'],
        text: 'القهوة لذيذة والمكان نظيف، لكن وقت الذروة يكون مزدحم.',
        date: 'قبل يومين',
        helpful: 18,
      },
      {
        id: 'r2',
        author: 'مستخدم من الجامعة',
        overall: 5,
        tags: ['وقت انتظار طويل', 'أسعار مرتفعة'],
        text: 'الأسعار مرتفعة قليلاً والانتظار طويل، أتمنى يتحسن وقت الخدمة.',
        date: 'قبل 5 أيام',
        helpful: 6,
      },
    ],
  },
  {
    id: 'mqahi-alsahah',
    name: 'مقهى الساحة',
    category: 'مقهى',
    branch: 'الزاهر',
    building: 'الساحة الخارجية',
    access: 'في الساحة الخارجية أمام مبنى الجامعة',
    priceLevel: 2,
    description: 'القهوة لذيذة والمكان نظيف والتعامل سريع. أنصح بزيارته صباحاً.',
    ratingCount: 5,
    avgRating: 9.2,
    reviews: [
      {
        id: 'r3',
        author: 'مستخدم من الجامعة',
        overall: 9,
        tags: ['تجربة ممتازة', 'خدمة سريعة'],
        text: 'القهوة لذيذة والمكان نظيف والتعامل سريع.',
        date: 'قبل يوم',
        helpful: 3,
      },
    ],
  },
  {
    id: 'yor-meel',
    name: 'يور ميل',
    category: 'مطعم',
    branch: 'العابدية',
    building: 'داخل الجامعة',
    access: 'يُحدد الموقع التفصيلي لاحقاً',
    priceLevel: 1,
    description: 'مطعم داخل الجامعة، ولم تُنشر بعد تقييمات من المجتمع.',
    ratingCount: 0,
    avgRating: null,
    reviews: [],
  },
  {
    id: 'wahj-library',
    name: 'مكتبة وهج',
    category: 'خدمات جامعية',
    branch: 'الزاهر',
    building: 'مبنى ط',
    access: 'الدور الأرضي، أمام بوابة الجوهرة',
    priceLevel: 1,
    description: 'خدمات مكتبية وطباعة.',
    ratingCount: 0,
    avgRating: null,
    reviews: [],
  },
  {
    id: 'onss',
    name: 'ONSS',
    category: 'خدمات جامعية',
    branch: 'الزاهر',
    building: 'داخل الجامعة',
    access: 'حسب وصف المستخدم',
    priceLevel: 1,
    description: 'خدمات جامعية وأنشطة وفعاليات.',
    ratingCount: 0,
    avgRating: null,
    reviews: [],
  },
]

export function getPlace(id: string): Place | undefined {
  return places.find(p => p.id === id)
}
