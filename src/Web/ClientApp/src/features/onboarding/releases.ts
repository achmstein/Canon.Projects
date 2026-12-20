/**
 * What is new, newest first, as the app tells it once after an update. Add a release at the top
 * when something the user will notice changes; its id only has to differ from the one before.
 */
export type Release = {
  id: string
  items: { title: { ar: string; en: string }; body: { ar: string; en: string } }[]
}

export const releases: Release[] = [
  {
    id: '2026-12-20',
    items: [
      {
        title: { ar: 'المقايسة الابتدائية', en: 'The preliminary estimate' },
        body: {
          ar: 'أضفها في خطوة «العقد» مكان المستشفى: دفعة 60% تُحسب من إجماليها قبل الضريبة، ثم تُكمل دفعة 80% المصروف إلى 80% من صافي المستخلص النهائي.',
          en: "Add it in the Contract step, where the hospital was: the 60% comes from its total before tax, then the 80% tops up what was paid to 80% of the final invoice's net.",
        },
      },
    ],
  },
  {
    id: '2026-12-18',
    items: [
      {
        title: { ar: 'التطبيق على شاشتك', en: 'The app on your home screen' },
        body: {
          ar: 'من «المزيد» ← «ثبّت التطبيق» ليفتح بلمسة واحدة وبملء الشاشة.',
          en: 'More, then Install the app: it opens in one tap, full screen.',
        },
      },
      {
        title: { ar: 'الأهم أولًا', en: 'Most urgent first' },
        body: {
          ar: 'في «اليوم» يأتي في أعلى كل مهمة ما انتظر أطول، وترى منذ كم يوم.',
          en: 'On Today, what has waited longest comes first in each job, with how many days.',
        },
      },
      {
        title: { ar: 'الطراز يملأ المواصفات', en: 'The model fills in the specs' },
        body: {
          ar: 'اختر طراز الجهاز فيُملأ الكابل والقاطع والضمان مما سجّلته من قبل لنفس الطراز. غيّر ما يختلف.',
          en: 'Pick the device model and the cable, breaker and warranty are filled in from your earlier sites with it. Change any that differ.',
        },
      },
      {
        title: { ar: 'المواقع حسب الأولوية', en: 'Sites by priority' },
        body: {
          ar: 'صفحة المواقع تبدأ بالشيكات المتأخرة ثم المستحقة، والمسدّد في الآخر.',
          en: 'The Sites page starts with overdue cheques, then cheques due; settled sites come last.',
        },
      },
      {
        title: { ar: 'قواعد العمل', en: 'Work rules' },
        body: {
          ar: 'الإعدادات تشرح الآن ما تفعله كل قاعدة وأثرها الآن.',
          en: 'Settings now say what each rule does and what it affects right now.',
        },
      },
    ],
  },
]
