export interface ExternalRetailerLink {
  label: string;
  url: string;
  primary?: boolean;
}

export interface ProductItem {
  id: string;
  titleAr: string;
  subtitleEn: string;
  author: string;
  badge: string;
  description: string;
  highlights: string[];
  /** 'external' now; ready to switch to 'checkout' when payment gateway is connected */
  purchaseMode: 'external' | 'coming_soon';
  links?: ExternalRetailerLink[];
}

export const PRODUCTS_CATALOG: ProductItem[] = [
  {
    id: 'the-grid-book',
    titleAr: 'كتاب The Grid — الشبكة: النموذج الشامل لنجاح الأعمال',
    subtitleEn: 'The Grid: The Decision-Making Tool for Every Business',
    author: 'Matt Watkinson',
    badge: 'المرجع الأساسي للتطبيق',
    description:
      'الكتاب الذي بُنيت عليه النقاط الـ 27 في هذا التطبيق. يشرح كيف تترابط مربعات المشروع التسعة (المرغوبية، الربحية، والاستمرارية) وكيف يؤثر كل قرار واحد على كامل منظومة عملك.',
    highlights: [
      'إطار عملي من 9 مربعات و27 عنصراً لفحص أي مشروع تجاري',
      'يكشف الأثر المتسلسل للقرارات قبل الوقوع في الأخطاء المكلفة',
      'متوفر بنسخة ورقية ورقمية باللغتين الإنجليزية والعربية',
    ],
    purchaseMode: 'external',
    links: [
      {
        label: 'شراء الكتاب من أمازون السعودية',
        url: 'https://www.amazon.sa/dp/1847941885',
        primary: true,
      },
      {
        label: 'Amazon.com',
        url: 'https://www.amazon.com/dp/1847941885',
      },
      {
        label: 'مكتبة جرير',
        url: 'https://www.jarir.com/catalogsearch/result?search=The+Grid+Matt+Watkinson',
      },
    ],
  },
];
