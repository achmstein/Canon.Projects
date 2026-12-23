using Canon.Projects.Domain.Common;
using Canon.Projects.Domain.Epoxy;
using Canon.Projects.Domain.Settings;
using Canon.Projects.Domain.Sites;

namespace Canon.Projects.Domain.UnitTests;

/// <summary>
/// The air conditioning supplier is paid 90% once the units are supplied and installed and the
/// remaining 10% two months after the hand-over; the epoxy supplier is paid 100% once the epoxy is in the stores.
/// </summary>
public class SupplierChequesTests
{
    private static readonly DateOnly Day = new(2026, 3, 10);
    private const PaymentTrack Ac = PaymentTrack.AirConditioning;

    private static Site NewSite() => new() { Name = "Site", AcUnits = 50_000m, AcSupplier = "مورد التكييفات" };

    [Test]
    public void Ac90_WaitsForInstallation()
    {
        var site = NewSite();

        site.BlockerFor(Ac, Stage.S90, Day).ShouldBe(StageBlocker.NotInstalled);
        Should.Throw<DomainException>(() => site.RequestCheque(Ac, Stage.S90, Day)).Code.ShouldBe("NotInstalled");

        site.AcInstalledOn = Day;
        site.RequestCheque(Ac, Stage.S90, Day);
        site.AcPayment90.Status.ShouldBe(PaymentStatus.Requested);
        site.Payment90.Status.ShouldBe(PaymentStatus.NotRequested);
    }

    [Test]
    public void Ac100_WaitsFor90AndHandOver()
    {
        var site = NewSite();
        site.AcInstalledOn = Day;

        site.BlockerFor(Ac, Stage.S100, Day).ShouldBe(StageBlocker.EarlierStageUnpaid);
        site.RecordPayment(Ac, Stage.S90, Day, "123");
        site.BlockerFor(Ac, Stage.S100, Day).ShouldBe(StageBlocker.NotDelivered);
        Should.Throw<DomainException>(() => site.RecordPayment(Ac, Stage.S100, Day, null)).Code.ShouldBe("NotDelivered");

        site.IsDelivered = true;
        site.DeliveredOn = Day;
        var due = Day.AddMonths(2);
        site.BlockerFor(Ac, Stage.S100, due.AddDays(-1)).ShouldBe(StageBlocker.WaitingPeriod);
        Should.Throw<DomainException>(() => site.RequestCheque(Ac, Stage.S100, due.AddDays(-1))).Code.ShouldBe("WaitingPeriod");
        site.RecordPayment(Ac, Stage.S100, due, "124");
        site.AcPayment100.Status.ShouldBe(PaymentStatus.Paid);
    }

    [Test]
    public void AcCheques_AreWorkedOutFromItsInvoice_AndLeaveTheContractorAlone()
    {
        var site = NewSite();
        site.FinalInvoice = 100_000m;
        var metrics = SiteCalculator.Calculate(site, new SystemSettings(), Day);

        metrics.AcTranches.Select(t => t.Amount).ShouldBe([45_000m, 5_000m]);
        metrics.Total.ShouldBe(100_000m);
        Should.Throw<DomainException>(() => site.RequestCheque(Ac, Stage.S60, Day)).Code.ShouldBe("UnknownStage");
    }

    [Test]
    public void AcUndo_TakesBackTheLatestStepOnly()
    {
        var site = NewSite();
        site.AcInstalledOn = Day;
        site.IsDelivered = true;
        site.RecordPayment(Ac, Stage.S90, Day, null);
        site.RequestCheque(Ac, Stage.S100, Day);

        Should.Throw<DomainException>(() => site.Undo(Ac, Stage.S90)).Code.ShouldBe("LaterStageStarted");
        site.Undo(Ac, Stage.S100);
        site.Undo(Ac, Stage.S90);
        site.AcPayment90.Status.ShouldBe(PaymentStatus.NotRequested);
    }

    [Test]
    public void EpoxyCheque_IsDueOnDelivery_AndNeedsASupplier()
    {
        var receipt = new EpoxyReceipt { Date = Day, Quantity = 10 };

        Should.Throw<DomainException>(() => receipt.RequestCheque(Day)).Code.ShouldBe("NoSupplier");
        receipt.Supplier = "مورد الإيبوكسي";
        Should.Throw<DomainException>(() => receipt.RequestCheque(Day.AddDays(-1))).Code.ShouldBe("BeforeDelivery");

        receipt.RequestCheque(Day);
        Should.Throw<DomainException>(() => receipt.RecordPayment(Day.AddDays(-1), null)).Code.ShouldBe("BeforeDelivery");
        receipt.RecordPayment(Day.AddDays(3), "77");
        receipt.Payment.Status.ShouldBe(PaymentStatus.Paid);

        receipt.Undo();
        receipt.Payment.Status.ShouldBe(PaymentStatus.Requested);
    }
}
