using Canon.Projects.Application.Epoxy;
using Canon.Projects.Application.Sites;
using Canon.Projects.Application.Today;
using Canon.Projects.Domain.Contractors;
using Canon.Projects.Domain.Epoxy;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Application.UnitTests;

/// <summary>The day's tasks follow from the stage conditions, the alerts and the epoxy stock.</summary>
public class TodayTasksTests
{
    private static readonly DateOnly Today = new(2026, 6, 15);
    private static readonly SystemSettings Settings = new() { ChequeOverdueDays = 30, EpoxyMinimum = 10 };
    private static readonly Contractor Contractor = new() { Name = "المقاول" };

    private static Site NewSite(string name = "Site", string contract = "53", decimal? invoice = 100_000m) =>
        new() { Name = name, ContractNumber = contract, FinalInvoice = invoice, Contractor = Contractor };

    private static List<TodayTask> Build(IEnumerable<Site> sites, IEnumerable<EpoxyReceipt>? receipts = null, decimal epoxyBalance = 100)
    {
        var views = sites.Select(s => new SiteView(s, SiteCalculator.Calculate(s, Settings, Today))).ToList();
        var epoxy = EpoxySummary.From(Settings, epoxyBalance, 0);
        return TodayTasks.Build(views, (receipts ?? []).ToList(), epoxy, Settings, Today);
    }

    [Test]
    public void NewSite_AsksFor60Cheque()
    {
        var tasks = Build([NewSite()]);

        var task = tasks.ShouldHaveSingleItem();
        task.Kind.ShouldBe(TaskKind.RequestCheque);
        task.Urgency.ShouldBe(TaskUrgency.Now);
        task.Stage.ShouldBe(60);
        task.Amount.ShouldBe(60_000m);
    }

    [Test]
    public void UnknownInvoice_StillAsksForCheque_AndAsksForInvoiceOnlyOnceHandedOver()
    {
        var site = NewSite(invoice: null);
        var tasks = Build([site]);

        tasks.Single(t => t.Kind == TaskKind.RequestCheque).Amount.ShouldBeNull();
        tasks.ShouldNotContain(t => t.Kind == TaskKind.MissingInvoice);

        site.IsDelivered = true;
        Build([site]).Single(t => t.Kind == TaskKind.MissingInvoice).Urgency.ShouldBe(TaskUrgency.Soon);
    }

    [Test]
    public void Estimate_GivesThe60ChequeItsAmount_BeforeTheFinalInvoice()
    {
        var site = NewSite(invoice: null);
        site.PreliminaryEstimate = 289_270m;

        Build([site]).Single(t => t.Kind == TaskKind.RequestCheque).Amount.ShouldBe(173_562m);
    }

    [Test]
    public void NotHandedOver_CarriesTheReason()
    {
        var site = NewSite();
        site.RecordPayment(Stage.S60, Today.AddDays(-5), "1");
        site.HandoverHold = "في انتظار التكييف";

        Build([site]).Single(t => t.Kind == TaskKind.ConfirmHandover).Note.ShouldBe("في انتظار التكييف");
    }

    [Test]
    public void Paid60_NotHandedOver_AsksAboutHandover()
    {
        var site = NewSite();
        site.RecordPayment(Stage.S60, Today.AddDays(-5), "1");

        var task = Build([site]).ShouldHaveSingleItem();
        task.Kind.ShouldBe(TaskKind.ConfirmHandover);
        task.Stage.ShouldBe(80);
    }

    [Test]
    public void HandoversWaitingLongest_ComeFirst()
    {
        Site Paid60(string name, int daysAgo)
        {
            var site = NewSite(name);
            site.RecordPayment(Stage.S60, Today.AddDays(-daysAgo), null);
            return site;
        }

        var tasks = Build([Paid60("Alpha", 5), Paid60("Beta", 40), Paid60("Gamma", 12)]);

        tasks.Select(t => t.SiteName).ShouldBe(["Beta", "Gamma", "Alpha"]);
        tasks.Select(t => t.Days).ShouldBe([40, 12, 5]);
    }

    [Test]
    public void FundsFromJapan_OneTaskPerContract()
    {
        Site Waiting(string name, string contract)
        {
            var site = NewSite(name, contract);
            site.IsDelivered = true;
            site.RecordPayment(Stage.S60, Today.AddMonths(-6), null);
            site.RecordPayment(Stage.S80, Today.AddMonths(-5), null);
            site.RecordPayment(Stage.S90, Today.AddMonths(-2), null);
            return site;
        }

        var tasks = Build([Waiting("A", "53"), Waiting("B", "53"), Waiting("C", "91")]).Where(t => t.Kind == TaskKind.RecordFunds).ToList();

        tasks.Count.ShouldBe(2);
        var shared = tasks.Single(t => t.ContractNumber == "53");
        shared.Count.ShouldBe(2);
        shared.SiteName.ShouldBeNull();
        tasks.Single(t => t.ContractNumber == "91").SiteName.ShouldBe("C");
    }

    [Test]
    public void RequestedCheque_WaitsThenIsOverdue()
    {
        var recent = NewSite("Recent");
        recent.RequestCheque(Stage.S60, Today.AddDays(-3));
        var late = NewSite("Late");
        late.RequestCheque(Stage.S60, Today.AddDays(-45));

        var tasks = Build([recent, late]);

        tasks.Single(t => t.SiteName == "Recent").ShouldSatisfyAllConditions(
            t => t.Kind.ShouldBe(TaskKind.ChequeWaiting),
            t => t.Urgency.ShouldBe(TaskUrgency.Waiting),
            t => t.Days.ShouldBe(3));
        tasks.Single(t => t.SiteName == "Late").ShouldSatisfyAllConditions(
            t => t.Kind.ShouldBe(TaskKind.ChequeOverdue),
            t => t.Urgency.ShouldBe(TaskUrgency.Now),
            t => t.Days.ShouldBe(45));
        tasks[0].SiteName.ShouldBe("Late");
    }

    [Test]
    public void Stage90_ComesUpBeforeItFallsDue()
    {
        var site = NewSite();
        site.IsDelivered = true;
        site.RecordPayment(Stage.S60, Today.AddMonths(-4), null);
        site.RecordPayment(Stage.S80, Today.AddMonths(-2).AddDays(10), null);

        var task = Build([site]).ShouldHaveSingleItem();
        task.Kind.ShouldBe(TaskKind.Stage90Soon);
        task.Days.ShouldBe(10);
    }

    [Test]
    public void AcSupplier_WaitsForInstallation()
    {
        var site = NewSite();
        site.RequestCheque(Stage.S60, Today);
        site.AcSupplier = "مورد";
        site.AcUnits = 50_000m;

        var task = Build([site]).Single(t => t.Track == PaymentTrack.AirConditioning);
        task.Kind.ShouldBe(TaskKind.RecordAcInstall);
        task.Payee.ShouldBe("مورد");
    }

    [Test]
    public void LowEpoxy_AndSupplierCheque()
    {
        var receipt = new EpoxyReceipt { Date = Today.AddDays(-2), Quantity = 50, Supplier = "مورد الإيبوكسي", Amount = 9_000m };

        var tasks = Build([], [receipt], epoxyBalance: 5);

        tasks.Single(t => t.Kind == TaskKind.EpoxyStock).Quantity.ShouldBe(5);
        tasks.Single(t => t.Kind == TaskKind.EpoxyCheque).ShouldSatisfyAllConditions(
            t => t.ReceiptId.ShouldBe(receipt.Id),
            t => t.Amount.ShouldBe(9_000m),
            t => t.Days.ShouldBe(2));
    }

    [Test]
    public void SettledSite_HasNoTasks()
    {
        var site = NewSite();
        site.IsDelivered = true;
        site.FundsReceivedOn = Today.AddMonths(-1);
        site.RecordPayment(Stage.S60, Today.AddMonths(-6), null);
        site.RecordPayment(Stage.S80, Today.AddMonths(-5), null);
        site.RecordPayment(Stage.S90, Today.AddMonths(-2), null);
        site.RecordPayment(Stage.S100, Today.AddDays(-1), null);

        Build([site]).ShouldBeEmpty();
    }
}
