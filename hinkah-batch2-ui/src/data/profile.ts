// بيانات تجريبية لعرض صفحة الحساب، تُستبدل بـ Firestore بعد ربط Firebase
export const profile = {
  displayName: 'اسم المستخدم',
  role: 'طالب في جامعة أم القرى',
  likes: 186,
  placesRated: 12,
  ratingsCount: 24,
}

export const myRatings = [
  { id: 'm1', placeId: 'mqahi-alsahah', placeName: 'مقهى الساحة', score: 9.4, text: 'القهوة لذيذة والمكان نظيف.', date: 'قبل يومين' },
  { id: 'm2', placeId: 'barnz', placeName: 'بارنز', score: 8.0, text: 'تجربة مريحة، لكن الذروة مزدحمة.', date: 'قبل أسبوع' },
]

export const myComments = [
  { id: 'c1', placeId: 'mqahi-alsahah', placeName: 'مقهى الساحة', text: 'القهوة لذيذة والمكان نظيف، وتجربتي كانت مريحة.', date: 'قبل يومين' },
  { id: 'c2', placeId: 'yor-meel', placeName: 'يور ميل', text: 'أشكر فريق العمل على سرعة الخدمة وحسن التعامل.', date: 'قبل 5 أيام' },
]

export const myReplies = [
  { id: 'r1', placeId: 'mqahi-alsahah', placeName: 'مقهى الساحة', text: 'شكراً لمشاركتك، يسعدنا أن تجربتك كانت جيدة.', date: 'قبل يومين' },
  { id: 'r2', placeId: 'yor-meel', placeName: 'يور ميل', text: 'أوضحنا تفاصيل الخدمة وأجبنا عن استفسار الزوار.', date: 'قبل 3 أيام' },
]

export const favorites = [
  { placeId: 'mqahi-alsahah', name: 'مقهى الساحة', meta: 'الزاهر • مقهى', rating: '9.2/10' },
  { placeId: 'yor-meel', name: 'يور ميل', meta: 'العبادية • مطعم', rating: '8.4/10' },
  { placeId: 'wahj-library', name: 'مكتبة وهج', meta: 'الزاهر • خدمات', rating: '—' },
]

export type SuggestionStatus = 'pending' | 'approved' | 'needs_edit'

export const mySuggestions: { id: string; name: string; meta: string; status: SuggestionStatus }[] = [
  { id: 's1', name: 'مقهى النخبة', meta: 'الزاهر • مقهى', status: 'pending' },
  { id: 's2', name: 'مكتبة المعرفة', meta: 'العبادية • خدمات', status: 'approved' },
  { id: 's3', name: 'مطعم جديد', meta: 'الزاهر • مطعم', status: 'needs_edit' },
]
