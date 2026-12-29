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
    id: '2026-12-29',
    items: [
      {
        title: { ar: 'بنود الطرف الثالث لكل موقع', en: '3rd party items, site by site' },
        body: {
          ar: 'اختر بنود الموقع أو اكتب أي بند آخر. يُسجَّل البند بمجرد اختياره، دون تاريخ.',
          en: "Pick the site's items or type any other. An item is recorded as soon as it is picked, without a date.",
        },
      },
      {
        title: { ar: 'تصفية المواقع حسب الإيبوكسي', en: 'Filter sites by epoxy' },
        body: {
          ar: 'في صفحة المواقع، اعرض المواقع التي بها إيبوكسي، من الشركة أو من العميل، أو المواقع التي بدونه.',
          en: 'On the Sites page, show the sites that use epoxy, by us or by the client, or those without it.',
        },
      },
    ],
  },
  {
    id: '2026-12-27-4',
    items: [
      {
        title: { ar: 'شاشات أبسط', en: 'Simpler screens' },
        body: {
          ar: 'تعرض الشاشات ما عليك فعله فقط. اضغط ⓘ بجانب أي بند لتعرف سببه أو معناه.',
          en: 'Screens show only what to do. Tap ⓘ beside anything to see why, or what it means.',
        },
      },
    ],
  },
  {
    id: '2026-12-27-3',
    items: [
      {
        title: { ar: 'خطوة لدخول الجهاز و3rd party', en: 'A step for the device and 3rd party entry' },
        body: {
          ar: 'بعد الانتهاء من تجهيز الموقع سجّل دخول الجهاز والطرف الثالث، ثم الرقم المسلسل ومدة الضمان في التركيب. وشهادتا التدريب وقياس التسريب اختياريتان.',
          en: 'Once the site is finished, record the device and the 3rd party items coming in, then the serial number and the warranty in the installation. The training and leakage certificates are optional.',
        },
      },
      {
        title: { ar: 'تاريخ واحد للتركيب والتسليم', en: 'One date for installation and hand-over' },
        body: {
          ar: 'تاريخ التركيب والتشغيل يُسجَّل في التسليم النهائي، وعنده يستحق شيك 80% للمقاول وشيك 10% للتكييفات.',
          en: "The installation and operation date is recorded at the final hand-over. The contractor's 80% and the A/C's 10% fall due on it.",
        },
      },
      {
        title: { ar: 'خانات جديدة في التجهيز', en: 'New in the preparation' },
        body: {
          ar: 'قيمة الزجاج الرصاص، وملاحظة المكتب، والكهرباء، وقيمة التكييفات. ويظهر طلب صرف البضاعة للطباعة فور إدخال كمية الإيبوكسي. ورقم المقايسة ورقم فاتورة التكييفات اختياريان.',
          en: 'The lead glass value, a desk note, the electricity and the A/C value. The store issue request is ready to print as soon as the epoxy quantity is in. The estimate and A/C invoice numbers are optional.',
        },
      },
    ],
  },
  {
    id: '2026-12-27-2',
    items: [
      {
        title: { ar: 'يكفي اعتماد واحد للرسم', en: 'One approval is enough' },
        body: {
          ar: 'اعتماد الجهة أو اعتماد الإدارة العامة للأشعة: يكفي أحدهما لإكمال الرسم الهندسي، ويمكن تسجيل الاثنين.',
          en: 'Approval from the facility or from the General Administration of Radiology completes the drawings. You can still record both.',
        },
      },
      {
        title: { ar: 'شيك 60% قبل تجهيز الموقع', en: 'The 60% before the preparation' },
        body: {
          ar: 'بعد الرسم التنفيذي واستلام الموقع سجّل المقاول والمقايسة في خطوتهما الجديدة، ثم اطلب شيك 60%. ويستمر التجهيز دون انتظار صرفه.',
          en: 'Once the executive drawing is done and the site received, record the contractor and the estimate in their own new step, then request the 60% cheque. The preparation goes on without waiting for it.',
        },
      },
      {
        title: { ar: 'معاينة أدق', en: 'A closer inspection' },
        body: {
          ar: 'سؤال لكابل الكهرباء وسؤال للكابل الأرضي. وإن وُجد مكان للتشوين ولم يُشوَّن الجهاز بعد، فاترك التاريخ لاحقًا.',
          en: 'The power cable and the earthing cable are asked about separately. If there is a storage place but the device is not stored yet, leave the date for later.',
        },
      },
      {
        title: { ar: 'فاتورة التكييفات لاحقًا', en: 'The A/C invoice comes later' },
        body: {
          ar: 'في التجهيز يكفي اسم مورد التكييفات وتاريخ التركيب، وتُطلب الفاتورة عند استحقاق شيكه الأول. والمكتب (Desk) ورقم الفاتورة اختياريان.',
          en: "The preparation only needs the A/C supplier's name and the installation date; the invoice is asked for when its first cheque is due. The desk and the invoice number are optional.",
        },
      },
    ],
  },
  {
    id: '2026-12-23',
    items: [
      {
        title: { ar: 'صفحة موقع أسهل', en: 'An easier site page' },
        body: {
          ar: 'بطاقة «الآن» تقول لك المطلوب وزر واحد يبدأه. وبنود التجهيز تُسجَّل بضغطة واحدة بتاريخ اليوم. وبجانب كل خطوة الشيك الذي تفتحه.',
          en: 'The Now card says what is needed, with one button to start it. Preparation items are ticked off with one tap, dated today. Each step shows the cheque it opens.',
        },
      },
      {
        title: { ar: 'الإيبوكسي من العميل', en: 'Epoxy from the client' },
        body: {
          ar: 'توريد الإيبوكسي إما من الشركة أو من العميل، بدلًا من المقاول.',
          en: 'The epoxy is supplied by us or by the client, no longer by the contractor.',
        },
      },
      {
        title: { ar: 'خطوات الموقع بالترتيب', en: 'The site, step by step' },
        body: {
          ar: 'المعاينة، ثم الرسم الهندسي واعتماد العميل، ثم تجهيز الموقع بكل بنوده، ثم التركيب، ثم التسليم. كل خطوة تفتح بعد انتهاء ما قبلها.',
          en: "The inspection, the drawings and the client's approval, the site preparation item by item, the installation, then the hand-over. Each step opens once the one before it is finished.",
        },
      },
      {
        title: { ar: 'موقع جديد أسرع', en: 'A quicker new site' },
        body: {
          ar: 'اسم الموقع والمهندس وموديل الجهاز فقط. المقاول ورقم العقد والمقايسة تُسجَّل في خطوة تجهيز الموقع.',
          en: 'Just the name, the engineer and the device model. The contractor, contract number and estimate are recorded in the preparation step.',
        },
      },
      {
        title: { ar: 'الضمان من التسليم', en: 'Warranty from the hand-over' },
        body: {
          ar: 'مدة الضمان تُسأل عند التسليم وتُحسب من تاريخه.',
          en: 'The warranty period is asked for at the hand-over, and runs from its date.',
        },
      },
      {
        title: { ar: 'مواعيد جديدة للشيكات', en: 'New cheque dates' },
        body: {
          ar: 'دفعة 60% بعد الانتهاء من تجهيز الموقع. ودفعة 90% للمقاول والـ10% الباقية للتكييفات بعد شهرين من تاريخ التسليم.',
          en: "The 60% falls due once the preparation is finished. The contractor's 90% and the A/C supplier's remaining 10% fall due two months after the hand-over.",
        },
      },
      {
        title: { ar: 'المستخلص النهائي بعد التركيب', en: 'Final invoice after the installation' },
        body: {
          ar: 'بمجرد تسجيل تاريخ التركيب والتشغيل يطلب منك «اليوم» المستخلص النهائي.',
          en: 'As soon as the installation date is recorded, Today asks for the final invoice.',
        },
      },
    ],
  },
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
