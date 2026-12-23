import type { ReactNode } from 'react'
import type { SettingsDto, SiteDto } from '@/web-api-client'
import { cn } from '@/lib/utils'
import { addresseeOf, certificateWording, deviceModelNamed, durationText, signatory } from './site-documents'

/**
 * The papers a site prints besides its cheque requests, each one A4 page and worded as the
 * company's own templates: the store issue request for epoxy, the requirements letter and the
 * warranty certificate (in Arabic, on the pre-printed letterhead), and the contract's own
 * certificates (in English, blank, to fill in by hand).
 */

const paperDate = (v: string | undefined) => {
  if (!v) return '      /      /      '
  const [y, m, d] = v.split('-')
  return `${d} / ${m} / ${y}`
}

const plainNumber = (v: number | undefined) => (v == null ? '' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(v))

function Page({ children, className, ltr }: { children: ReactNode; className?: string; ltr?: boolean }) {
  return (
    <div
      dir={ltr ? 'ltr' : 'rtl'}
      lang={ltr ? 'en' : 'ar'}
      className={cn('mx-auto box-border flex h-[297mm] w-[210mm] flex-col overflow-hidden bg-white text-black paper-form', className)}
      style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
    >
      {children}
    </div>
  )
}

/**
 * A letter on the company's pre-printed paper: the logo and name sit in its top 45 mm and the
 * addresses in its bottom 42 mm, so the text keeps clear of both.
 */
function Letter({ children }: { children: ReactNode }) {
  return <Page className='px-[24mm] pt-[50mm] pb-[46mm] paper-heading leading-[2]'>{children}</Page>
}

function Signature() {
  return (
    <div className='mt-[12mm] flex justify-end'>
      <div className='text-center leading-[1.9] font-bold'>
        <div>شركة {signatory.company}</div>
        <div className='mt-[12mm]'>{signatory.title}</div>
      </div>
    </div>
  )
}

const Latin = ({ children }: { children: ReactNode }) => (
  <bdi dir='ltr' className='font-bold'>
    {children}
  </bdi>
)

/** جواب الكهرباء: what the hospital must prepare for the device's room, with the figures entered for this site. */
export function ElectricalLetter({ site, date }: { site: SiteDto; date: string }) {
  const known = deviceModelNamed(site.deviceModel)
  return (
    <Letter>
      <div className='font-bold'>السادة / {addresseeOf(site)}</div>
      <div className='font-bold'>
        الموضوع : متطلبات جهاز الأشعة المقطعية
        {known && (
          <>
            {' '}
            - <bdi dir='ltr'>{known.slices}</bdi> مقطعًا
          </>
        )}
      </div>
      <div className='text-end'>
        القاهرة في : <bdi dir='ltr'>{paperDate(date)}</bdi>
      </div>
      <p className='mt-[5mm]'>تحية طيبة وبعد،،،</p>
      <p className='mt-[2mm] text-justify'>
        نحيط سيادتكم علمًا بمتطلبات تجهيز غرفة جهاز الأشعة المقطعية ماركة كانون موديل <Latin>{site.deviceModel}</Latin> المطلوبة من
        الجهة، وهي: توصيل وتركيب كابل كهرباء نحاسي معتمد بقطر <Latin>({site.electricalCable})</Latin> من شركة الكابلات أو السويدي
        بقاطع منفصل لا يقل عن <Latin>{site.breakerAmps}</Latin> أمبير وبقدرة لا تقل عن 36 كيلو من اللوحة الرئيسية بالمستشفى إلى
        اللوحة الخاصة بالجهاز في غرفة الماكينات، بحيث لا تزيد المسافة بين اللوحة الرئيسية بالمستشفى وغرفة الماكينات عن 30 مترًا.
      </p>
      <p className='mt-[2mm] text-justify'>
        وكذلك توصيل كابل أرضي لا يقل عن 25 مم ببئر منفصل لا يزيد عن نصف أوم مع تقديم شهادة معايرة تفيد بذلك، وأن يكون فرق الجهد بين
        بئر الأرضي <bdi dir='ltr'>(Earth)</bdi> وأرضي الحكومة <bdi dir='ltr'>(Neutral)</bdi> لا يزيد عن 2 فولت.
      </p>
      <p className='mt-[6mm] text-center'>وتفضلوا بقبول فائق الاحترام،،،</p>
      <Signature />
    </Letter>
  )
}

/** شهادة الضمان: the device, its serial number, and how long it is covered from its hand-over. */
export function WarrantyCertificate({ site }: { site: SiteDto }) {
  return (
    <Letter>
      <div className='font-bold'>السادة / {addresseeOf(site)}</div>
      <h1 className='mt-[6mm] text-center paper-title font-bold underline underline-offset-[2mm]'>شهادة ضمان</h1>
      <p className='mt-[6mm] text-justify'>
        تضمن شركة {signatory.company} بصفتها الوكيل الوحيد في جمهورية مصر العربية لشركة كانون للأجهزة الطبية اليابانية (توشيبا سابقًا)
        جهاز الأشعة المقطعية موديل <Latin>{site.deviceModel}</Latin> رقم مسلسل <Latin>{site.deviceSerial}</Latin> بالمستشفى، وذلك
        لمدة <span className='font-bold'>{site.warrantyMonths ? durationText(site.warrantyMonths) : ''}</span> من تاريخ{' '}
        {site.deliveredOn ? 'التسليم' : 'التركيب والتشغيل'} وهو <Latin>{paperDate(site.warrantyFrom ?? undefined)}</Latin>، وهذا الضمان ضد عيوب الصناعة ولا يسري في حالتي سوء الاستعمال أو
        الإهمال الجسيم.
      </p>
      <p className='mt-[2mm]'>وهذه شهادة منا بذلك.</p>
      <p className='mt-[6mm] text-center'>وتفضلوا بقبول فائق الاحترام،،،</p>
      <Signature />
    </Letter>
  )
}

const ISSUE_ROWS = 18

/** طلب صرف بضاعة: asks the store for the epoxy a site uses. The customer code is left for a pen. */
export function StoreIssueRequest({ site, settings, date }: { site: SiteDto; settings: SettingsDto; date: string }) {
  const cell = 'border border-black px-2'
  return (
    <Page className='px-[16mm] pt-[30mm] pb-[16mm] paper-text'>
      <h1 className='text-center paper-title font-bold underline underline-offset-[2mm]'>طلب صرف بضاعة</h1>

      <div className='mt-[10mm] space-y-[2.5mm] font-bold'>
        <div>
          التاريخ : <bdi dir='ltr'>{paperDate(date)}</bdi>
        </div>
        <div>اسم العميل : {addresseeOf(site)}</div>
        <div>كود العميل :</div>
        <div>
          رقم العقد : <bdi dir='ltr'>{site.contractNumber}</bdi>
        </div>
      </div>

      <table className='mt-[5mm] w-full border-collapse border-2 border-black text-center'>
        <thead>
          <tr className='h-[8mm] font-bold'>
            <th className={cn(cell, 'w-[12mm]')}>م</th>
            <th className={cell}>الصنف</th>
            <th className={cn(cell, 'w-[38mm]')}>رقم القطعة</th>
            <th className={cn(cell, 'w-[34mm]')} dir='ltr'>
              Ref.No.
            </th>
            <th className={cn(cell, 'w-[30mm]')}>الكمية</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: ISSUE_ROWS }, (_, i) => (
            <tr key={i} className='h-[7.5mm] font-semibold'>
              <td className={cell}>{i === 0 ? 1 : ''}</td>
              <td className={cell}>{i === 0 ? settings.epoxyItemName : ''}</td>
              <td className={cell} dir='ltr'>
                {i === 0 ? settings.epoxyPartNumber : ''}
              </td>
              <td className={cell} />
              <td className={cell}>{i === 0 ? `${plainNumber(site.epoxyQuantity ?? undefined)} ${settings.epoxyUnit}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className='mt-[8mm] font-bold'>المشروعات</div>
      <div className='mt-[10mm] flex justify-between px-[6mm] font-bold'>
        <span>رئيس القسم</span>
        <span>المستلم</span>
        <span>الاعتماد</span>
        <span>الحسابات</span>
      </div>
    </Page>
  )
}

/** The wording that differs between the contracts' certificates. */
const wordings = {
  upa: {
    party: 'UPA',
    us: 'Supplier',
    appendix: { cor: 'E', coico: 'N', cofcom: 'M' },
    receivedAt: '(The Buyer s warehouse)',
    representative: "The UPA's Representative:",
    coicoEndUser: 'As an authorized agent of the End USER as Appendix F, I confirm that the above information is accurate and correct.',
    cofcomCompleted: 'THIS CERTIFICATE IS TO CERTIFY THAT THE SUPPLIER HAS COMPLETED HIS OBLIGATIONS UNDER THIS CONTRACT EXCEPT FOR THE WARRANTY OBLIGATION',
    cofcomUs: 'As a duly authorized agent of the Supplier, I confirm that the above information is accurate and correct.',
    cofcomEndUser: "As an authorized agent of the UPA's or his Representative, I confirm that the above information is accurate and correct.",
  },
  goe: {
    party: 'GOE',
    us: 'Contractor',
    appendix: { cor: 'E', coico: 'M', cofcom: 'P' },
    receivedAt: '(Destinations as described in Attachment "F")',
    representative: "The GOE's or [End-user] Representative :",
    coicoEndUser:
      'As an authorized agent of the GOE\'s or [End-user] Representative as attachment "F", I confirm that the above information is accurate and correct.',
    cofcomCompleted: 'THIS CERTIFICATE IS TO CERTIFY THAT THE CONTRACTOR HAS COMPLETED HIS OBLIGATIONS UNDER THIS CONTRACT EXCEPT FOR THE WARRANTY OBLIGATION',
    cofcomUs: 'As a duly authorized agent of the Contractor, I confirm that the above information is accurate and correct.',
    cofcomEndUser:
      'As an authorized agent of the GOE\'s or [End-user] Representative as attachment "F", I confirm that the above information is accurate and correct.',
  },
}

function Certificate({ contractNumber, title, children }: { contractNumber: string; title: ReactNode; children: ReactNode }) {
  const w = wordings[certificateWording(contractNumber)]
  return (
    <Page ltr className='px-[20mm] pt-[16mm] pb-[16mm] paper-small leading-snug'>
      <div className='border-b border-black pb-[1mm]'>Contract # {contractNumber}</div>
      <h1 className='mt-[6mm] paper-heading font-bold'>{title}</h1>
      <div className='flex-1'>{children}</div>
      <div className='flex items-end justify-between font-bold'>
        <span className='border-t border-black pt-[1mm]'>For the {w.party}</span>
        <span className='border-t border-black pt-[1mm]'>For the {w.us}</span>
      </div>
    </Page>
  )
}

const box = 'border border-black px-[2mm] py-[1.2mm]'

function SignatureCells({ left, right }: { left: string; right: string }) {
  return (
    <div className='grid grid-cols-2'>
      {[left, right].map((text) => (
        <div key={text} className={cn(box, 'flex min-h-[62mm] flex-col')}>
          <p className='flex-1'>{text}</p>
          <div className='border-t-2 border-black pt-[1mm]'>Signature</div>
          <div className='mt-[8mm] border-t-2 border-black pt-[1mm]'>Title</div>
          <div className='mt-[1.5mm]'>Date:</div>
        </div>
      ))}
    </div>
  )
}

/** Certificate of Receipt, blank but for the contract number. */
export function CertificateOfReceipt({ contractNumber }: { contractNumber: string }) {
  const w = wordings[certificateWording(contractNumber)]
  return (
    <Certificate
      contractNumber={contractNumber}
      title={
        <>
          Appendix {w.appendix.cor}: <span className='underline'>CERTIFICATE OF RECEIPT</span>
        </>
      }
    >
      <p className='mt-[6mm]'>
        This certifies that the following shipment and invoice has been received by the {w.party}&apos;s or [ End-user ] Representative at{' '}
        <b>{w.receivedAt}</b>.
      </p>
      <div className='mt-[4mm] space-y-[7.5mm]'>
        {['CONTRACT #:', 'TERMS OF DELIVERY:', 'INVOICE NUMBER:', 'INVOICE DATE:', 'DATE RECEIVED:', 'PIECES:', 'WEIGHT:', 'VALUE:'].map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <p className='mt-[8mm] paper-text'>
        COMMENTS: please indicate any damage identified to have resulted during inland transportation, also note any discrepancies between
        number of items received and the number identified on the notice of availability.
      </p>
      <div className='mt-[2mm] space-y-[5.5mm]'>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className='h-0 border-b border-black' />
        ))}
      </div>
      <div className='mt-[8mm] font-bold underline'>{w.representative}</div>
      <div className='mt-[2mm] space-y-[2mm]'>
        <div>
          SIGNATURE: <span className='ms-[4mm] inline-block w-[60mm] border-b border-black' />
        </div>
        <div>
          NAME AND TITLE: <span className='inline-block w-[60mm] border-b border-black' />
        </div>
      </div>
      <p className='mt-[8mm] paper-tiny'>
        This certificate must be signed in three originals, one for the {w.us} and two for the {w.party}
      </p>
    </Certificate>
  )
}

/** Certificate of Installation and Checkout (CoICo), blank but for the contract number. */
export function CertificateOfInstallation({ contractNumber }: { contractNumber: string }) {
  const w = wordings[certificateWording(contractNumber)]
  return (
    <Certificate
      contractNumber={contractNumber}
      title={
        <>
          Appendix {w.appendix.coico}: <span className='underline'>CERTIFICATE OF INSTALLATION AND CHECKOUT (CoICo)</span>
        </>
      }
    >
      <div className='mt-[12mm] border border-black'>
        <div className={cn(box, 'font-bold')}>Contract Number:</div>
        <div className='grid grid-cols-[2fr_3fr]'>
          <div className={box}>CLIN No.:</div>
          <div className={box}>ITEM NOMENCLATURE:</div>
        </div>
        <div className={box}>DATE OF INSTALLATION COMPLETION:</div>
        <div className={box}>DATE OF ITEM TESTING FOR CHECKOUT:</div>
        <div className={box}>
          THIS CERTIFICATE IS TO CERTIFY THAT THE CONTRACTOR HAS SUCCESSFULLY COMPLETED INSTALLATION AND CHECKOUT OF THE ITEM LISTED ABOVE,
          AND THAT THE ITEM IS PERFORMING IN ACCORDANCE WITH THE CONTRACT SPECIFICATION.
        </div>
        <SignatureCells
          left='As a duly authorized agent of the Contractor, I confirm that the above information is accurate and correct.'
          right={w.coicoEndUser}
        />
      </div>
    </Certificate>
  )
}

/** Certificate of Final Completion (CoFCom), blank but for the contract number. */
export function CertificateOfCompletion({ contractNumber }: { contractNumber: string }) {
  const w = wordings[certificateWording(contractNumber)]
  return (
    <Certificate
      contractNumber={contractNumber}
      title={
        <>
          Appendix {w.appendix.cofcom}: <span className='underline'>CERTIFICATE OF FINAL COMPLETION (CoFCom)</span>
        </>
      }
    >
      <div className='mt-[12mm] border border-black'>
        <div className={cn(box, 'font-bold')}>Contract Number:</div>
        <div className={box}>FINAL COMPLETION DATE:</div>
        <div className={cn(box, 'min-h-[16mm]')}>{w.cofcomCompleted}</div>
        <SignatureCells left={w.cofcomUs} right={w.cofcomEndUser} />
      </div>
    </Certificate>
  )
}
