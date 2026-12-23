using ClosedXML.Excel;
using Canon.Projects.Application.Common.Interfaces;
using Canon.Projects.Application.Sites;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Infrastructure.Reports;

/// <summary>
/// Writes sites the way the original sheet kept them: under each stage, the date its cheque was paid,
/// or in red the date it was requested.
/// </summary>
public sealed class SitesExcelExporter : ISitesExporter
{
    public static string AlertLabel(SiteAlert a) => a switch
    {
        SiteAlert.ChequeOverdue => "شيك متأخر",
        SiteAlert.ChequeDue => "شيك مستحق الطلب",
        SiteAlert.NoProgress => "يحتاج متابعة",
        SiteAlert.MissingInvoice => "مستخلص ناقص",
        SiteAlert.Duplicate => "مكرر؟",
        SiteAlert.EpoxyQuantityMissing => "حدد كمية الإيبوكسي",
        _ => a.ToString(),
    };

    public static string NextStep(SiteMetrics m) => m.Phase switch
    {
        SitePhase.Completed => "مسدد",
        SitePhase.AwaitingCheque => $"في انتظار شيك {(int)m.Tranches.First(t => t.Status == PaymentStatus.Requested).Stage}%",
        _ => $"اطلب شيك {(int)m.NextStage!}%",
    };

    public byte[] Export(IReadOnlyList<SiteView> views, string title, DateOnly today)
    {
        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("المواقع");
        ws.RightToLeft = true;

        string[] headers =
        [
            "م", "المقاول", "اسم الموقع", "رقم العقد", "مهندس الموقع",
            "60%", "80%", "90%", "100%",
            "Lead Glass", "A/C'S", "المقايسة الابتدائية", "المستخلص النهائي",
            "المصروف", "في انتظار الشيك", "لم يطلب", "المتبقي",
            "الخطوة التالية", "التسليم", "تنبيه", "ملاحظات",
        ];
        const int firstMoney = 10, lastMoney = 17;

        ws.Cell(1, 1).Value = title;
        ws.Cell(1, 1).Style.Font.SetBold().Font.SetFontSize(14);
        ws.Cell(1, headers.Length).Value = today.ToDateTime(TimeOnly.MinValue);
        ws.Cell(1, headers.Length).Style.DateFormat.Format = "yyyy-mm-dd";
        ws.Cell(2, 1).Value = "التاريخ تحت كل نسبة = تاريخ صرف الشيك. باللون الأحمر = تاريخ طلب الشيك (لم يصرف بعد).";
        ws.Cell(2, 1).Style.Font.SetItalic().Font.SetFontColor(XLColor.Gray);

        for (var i = 0; i < headers.Length; i++) ws.Cell(3, i + 1).Value = headers[i];
        var header = ws.Range(3, 1, 3, headers.Length);
        header.Style.Font.SetBold().Fill.SetBackgroundColor(XLColor.FromHtml("#1F2937")).Font.SetFontColor(XLColor.White);

        var r = 4;
        var n = 0;
        foreach (var (s, m) in views)
        {
            var c = 1;
            ws.Cell(r, c++).Value = ++n;
            ws.Cell(r, c++).Value = s.Contractor?.Name;
            ws.Cell(r, c++).Value = s.Name;
            ws.Cell(r, c++).Value = s.ContractNumber;
            ws.Cell(r, c++).Value = s.Engineer?.Name;
            foreach (var t in m.Tranches)
            {
                var cell = ws.Cell(r, c++);
                if (t.Status == PaymentStatus.Paid && t.PaidOn is { } paid) cell.Value = paid.ToDateTime(TimeOnly.MinValue);
                else if (t.Status == PaymentStatus.Requested)
                {
                    if (t.RequestedOn is { } asked) cell.Value = asked.ToDateTime(TimeOnly.MinValue);
                    else cell.Value = "?";
                    cell.Style.Font.SetFontColor(XLColor.Red);
                }
            }
            ws.Cell(r, c++).Value = s.LeadGlass;
            ws.Cell(r, c++).Value = s.AcUnits;
            if (s.PreliminaryEstimate is { } estimate) ws.Cell(r, c).Value = estimate;
            c++;
            if (s.FinalInvoice is { } inv) ws.Cell(r, c).Value = inv;
            c++;
            ws.Cell(r, c++).Value = m.Paid;
            ws.Cell(r, c++).Value = m.Requested;
            ws.Cell(r, c++).Value = m.NotRequested;
            ws.Cell(r, c++).Value = m.Remaining;
            ws.Cell(r, c++).Value = NextStep(m);
            ws.Cell(r, c++).Value = s.IsDelivered ? "تم التسليم" : "";
            ws.Cell(r, c++).Value = string.Join("، ", m.Alerts.Select(AlertLabel));
            ws.Cell(r, c++).Value = s.Notes;
            r++;
        }

        var last = Math.Max(r - 1, 4);
        ws.Range(4, 6, last, 9).Style.DateFormat.Format = "yyyy-mm-dd";
        ws.Range(4, firstMoney, last, lastMoney).Style.NumberFormat.Format = "#,##0";

        ws.Cell(r, 2).Value = "الإجمالي";
        for (var col = 12; col <= lastMoney; col++)
            ws.Cell(r, col).FormulaA1 = $"SUM({ws.Cell(4, col).Address}:{ws.Cell(last, col).Address})";
        ws.Range(r, 1, r, headers.Length).Style.Font.SetBold().Fill.SetBackgroundColor(XLColor.FromHtml("#F3F4F6"));
        ws.Range(r, 12, r, lastMoney).Style.NumberFormat.Format = "#,##0";

        ws.SheetView.FreezeRows(3);
        ws.Range(3, 1, last, headers.Length).SetAutoFilter();
        ws.Columns().AdjustToContents(3, r);
        foreach (var col in ws.ColumnsUsed()) if (col.Width > 40) col.Width = 40;

        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }
}
